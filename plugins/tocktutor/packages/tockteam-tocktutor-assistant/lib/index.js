import { Service } from '@deepseek-ai/cordis';
import Schema from '@deepseek-ai/schemastery';
import { answerSearchQuery, expandAndSearch } from "./search-intelligence.js";
import { ProposalApprovalExecutor, } from "./approval.js";
import { ProposalQueue, MAIN_TOCKDRIVER_BINDING, } from "./proposals.js";
import { AssistantProposalStateStore } from "./proposal-state.js";
import { AgentContinuationRouter, } from "./agent-continuation.js";
import { registerAssistantReadTools } from "./read-tool-registration.js";
import { PennivoReadAdapter, REVIEWED_PENNIVO_READ_TOOLS, } from "./read-tools.js";
import { AssistantTurnBindingError, AssistantTurnBindingRegistry, } from "./turn-bindings.js";
import { organizedCaptureContent, publicTockDriverWriteResult, registerAssistantWriteTools, registerMainTockDriverWriteTools, } from "./write-tool-registration.js";
import { TockTutorAssistantGateway, } from "./remote.js";
const MAX_SEARCH_CANDIDATE_MAPS = 8;
function answerCandidateKey(candidate) {
    return JSON.stringify([
        candidate.path,
        candidate.line,
        candidate.lineEnd ?? null,
        candidate.preview,
        candidate.revision ?? null,
    ]);
}
function searchRequestKey(request) {
    return JSON.stringify({
        directory: request.directory?.trim() ?? '',
        mode: request.mode ?? 'query',
        modifiedFrom: request.modifiedFrom,
        modifiedTo: request.modifiedTo,
        query: request.query.trim(),
        titleOnly: request.titleOnly === true,
    });
}
function searchCandidateMapKey(vaultId, vaultGeneration, request) {
    return JSON.stringify({
        requestKey: searchRequestKey(request),
        vaultGeneration,
        vaultId,
    });
}
import { PennivoChildManager, } from "./pennivo-child.js";
import { ProductionAssistantTurnBinder, } from "./production-turns.js";
export { buildAssistantPrompt, boundToolText, redactBoundaryText, } from "./context.js";
export * from "./agent-continuation.js";
export * from "./approval.js";
export * from "./proposals.js";
export * from "./production-turns.js";
export * from "./read-tool-registration.js";
export * from "./read-tools.js";
export * from "./remote.js";
export * from "./remote-types.js";
export * from "./search-intelligence.js";
export * from "./text-turn.js";
export * from "./turn-bindings.js";
export * from "./write-tool-registration.js";
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/u;
export const Config = Schema.object({
    provider: Schema.string().min(1).max(128).pattern(IDENTIFIER_PATTERN).default('deepseek-official'),
    model: Schema.string().min(1).max(256).pattern(IDENTIFIER_PATTERN).default('deepseek-v4-flash'),
    writePermission: Schema.union([
        Schema.const('read-only'),
        Schema.const('propose'),
    ]).default('read-only'),
    aiSearch: Schema.union([
        Schema.const('off'),
        Schema.const('on-demand'),
        Schema.const('automatic'),
    ]).default('on-demand'),
});
export const ASSISTANT_SETTINGS_NAMESPACE = 'tocktutor-assistant';
export class NoteAssistant extends Service {
    static Config = Config;
    static inject = ['agents', 'noteVault', 'settings', 'storageDomain', 'subprocess', 'tools'];
    agents;
    noteVault;
    llm;
    settings;
    observedSettings;
    settingsAbort = new AbortController();
    childAbort = new AbortController();
    continuation;
    pennivoChild;
    readAdapter;
    productionTurns;
    turnBindings = new AssistantTurnBindingRegistry();
    vaultBarrier = Promise.resolve();
    permissionEpoch = 0;
    proposalQueue = new ProposalQueue();
    proposalAgents = new Map();
    proposalState;
    proposalPersistence = Promise.resolve();
    stagingProposals = new Set();
    decisionTasks = new Set();
    searchCandidateMaps = new Map();
    decisionAdmissionOpen = true;
    mainTockDriverDispose;
    constructor(ctx, config) {
        super(ctx, 'noteAssistant');
        this.agents = ctx.agents;
        this.noteVault = ctx.noteVault;
        this.llm = ctx.get('llm');
        this.settings = ctx.settings.register(ASSISTANT_SETTINGS_NAMESPACE, Config, { base: config });
        this.observedSettings = { ...this.settings.get() };
        this.continuation = new AgentContinuationRouter(ctx.agents, (agentId, agent) => agent.id === agentId && this.agents.get(agent.id) === agent);
        this.pennivoChild = new PennivoChildManager(ctx.subprocess, {
            onInstanceChange: instanceId => {
                this.childAbort.abort(new Error('Assistant child changed.'));
                this.childAbort = new AbortController();
                this.proposalQueue.invalidateForChild(instanceId);
                this.scheduleProposalPersistence();
                this.turnBindings.invalidateChild(instanceId);
            },
        });
        this.readAdapter = new PennivoReadAdapter(ctx.noteVault, binding => this.turnBindings.isCurrent(binding));
        this.productionTurns = new ProductionAssistantTurnBinder({
            bind: (agent, turn, messageId, signal) => this.bindProductionTurn(agent, turn, messageId, signal),
            requestConfig: (agent, turn, signal, config) => this.productionRequestConfig(agent, turn, signal, config),
        });
        this.syncMainTockDriverTools();
        ctx.on('settings/updated', (namespace) => {
            if (namespace === ASSISTANT_SETTINGS_NAMESPACE) {
                this.searchCandidateMaps.clear();
                this.observeSettings(this.settings.get());
            }
        });
        ctx.plugin(TockTutorAssistantGateway);
        ctx.on('note-vault/change', event => {
            this.searchCandidateMaps.clear();
            this.turnBindings.invalidateVault(event.vault);
            this.proposalQueue.invalidateVault(event.vault);
            this.scheduleProposalPersistence();
            if (event.action !== 'activated')
                return;
            this.productionTurns.invalidateAll();
            this.quiesceChild();
        });
        ctx.on('agent/inbox/claimed', ({ agent, message, turn }) => {
            this.productionTurns.onClaimed(agent, message, turn);
        });
        ctx.on('agent/inbox/discarded', ({ agent, message }) => {
            this.productionTurns.onDiscarded(agent, message);
        });
        ctx.on('agent/pre-step', (payload, next) => this.productionTurns.onPreStep(payload, next));
        ctx.on('agent/request', (payload, next) => this.productionTurns.onRequest(payload, next));
        ctx.on('agent/turn-stopping', ({ agent, turn }) => {
            this.productionTurns.onTurnStopping(agent, turn);
        });
        ctx.on('agent/status', ({ agent, status }) => {
            if (status === 'idle') {
                this.productionTurns.invalidateAgent(agent);
                this.turnBindings.invalidateAgent(agent);
            }
        });
        ctx.on('agent/disposed', ({ agent }) => {
            this.productionTurns.invalidateAgent(agent);
            this.turnBindings.invalidateAgent(agent);
        });
        ctx.effect(() => async () => {
            this.decisionAdmissionOpen = false;
            this.settingsAbort.abort(new Error('Assistant settings disposed.'));
            this.childAbort.abort(new Error('Assistant child disposed.'));
            this.productionTurns.dispose();
            this.turnBindings.dispose();
            this.mainTockDriverDispose?.();
            this.mainTockDriverDispose = undefined;
            await this.vaultBarrier.catch(() => undefined);
            await this.pennivoChild.dispose();
            await Promise.allSettled(this.decisionTasks);
            await this.proposalPersistence;
            await this.proposalState?.close();
        }, 'tocktutor-assistant Host lifecycle');
    }
    async [Service.init]() {
        this.proposalState = await AssistantProposalStateStore.open(this.ctx.storageDomain);
        const restored = this.proposalState.load();
        this.permissionEpoch = restored.permissionEpoch;
        this.proposalQueue = restored.queue;
        this.proposalAgents.clear();
        await this.proposalQueue.invalidateRestored(proposal => this.restoredProposalMismatch(proposal));
        await this.persistProposalState();
    }
    continueAgent(request, signal) {
        return this.continuation.route(request, signal);
    }
    continueBoundAgent(agent, request, signal) {
        if (this.agents.get(agent.id) !== agent
            || (agent.status !== 'idle' && agent.status !== 'running'))
            throw new AssistantTurnBindingError('STALE_TURN');
        return this.continuation.route({ ...request, agentId: agent.id }, signal, (resolved, message) => this.productionTurns.reserve(resolved, message.id));
    }
    bindAgentTurn(input) {
        this.observeSettings(this.settings.get());
        const settings = this.settings.get();
        const child = this.pennivoChild.active();
        const vault = this.noteVault.state;
        if (this.agents.get(input.agent.id) !== input.agent
            || (input.requestModelOverride !== true && (input.agent.options.provider !== settings.provider
                || input.agent.options.model !== settings.model))
            || child === null
            || child.instanceId !== input.childInstanceId
            || child.binding.vaultId !== input.vaultId
            || child.binding.vaultGeneration !== input.vaultGeneration
            || child.binding.writePermission !== settings.writePermission
            || !vault.active
            || vault.id !== input.vaultId
            || vault.generation !== input.vaultGeneration)
            throw new AssistantTurnBindingError('STALE_TURN');
        const { requestModelOverride: _requestModelOverride, ...bindingInput } = input;
        const lease = this.turnBindings.begin({
            ...bindingInput,
            provider: settings.provider,
            model: settings.model,
            permission: settings.writePermission,
            permissionEpoch: this.permissionEpoch,
        });
        try {
            const readTools = input.allowedTools.filter((tool) => (REVIEWED_PENNIVO_READ_TOOLS.includes(tool) && tool !== 'list_workspaces'));
            const writeTools = input.allowedTools.filter(tool => (tool === 'create_file'
                || tool === 'write_file'
                || tool === 'notes_stage_write'
                || tool === 'notes_organize_capture'));
            if (readTools.length > 0) {
                lease.addCleanup(registerAssistantReadTools(input.agent, this.readAdapter, this.turnBindings, readTools));
            }
            if (writeTools.length > 0) {
                lease.addCleanup(registerAssistantWriteTools(input.agent, this.readAdapter, { stage: proposal => this.stageBoundProposal(proposal) }, this.turnBindings, writeTools));
            }
            const currentChild = this.pennivoChild.active();
            const currentVault = this.noteVault.state;
            const currentSettings = this.settings.get();
            if (currentChild === null
                || currentChild.instanceId !== input.childInstanceId
                || currentChild.binding.vaultId !== input.vaultId
                || currentChild.binding.vaultGeneration !== input.vaultGeneration
                || currentChild.binding.writePermission !== settings.writePermission
                || !currentVault.active
                || currentVault.id !== input.vaultId
                || currentVault.generation !== input.vaultGeneration
                || currentSettings.provider !== settings.provider
                || currentSettings.model !== settings.model
                || currentSettings.writePermission !== settings.writePermission)
                throw new AssistantTurnBindingError('STALE_TURN');
            return lease;
        }
        catch (error) {
            lease.end();
            throw error;
        }
    }
    syncMainTockDriverTools() {
        const enabled = this.settings.get().writePermission === 'propose';
        if (enabled && this.mainTockDriverDispose === undefined) {
            this.mainTockDriverDispose = registerMainTockDriverWriteTools(this.ctx.tools, {
                organize: (args, signal) => this.organizeMainTockDriverCapture(args, signal),
                stage: (args, signal) => this.stageMainTockDriverWrite(args, signal),
            });
        }
        else if (!enabled && this.mainTockDriverDispose !== undefined) {
            this.mainTockDriverDispose();
            this.mainTockDriverDispose = undefined;
        }
    }
    mainTockDriverFacts(signal, vaultId) {
        if (signal.aborted)
            throw new AssistantTurnBindingError('ABORTED');
        if (!this.decisionAdmissionOpen)
            throw new AssistantTurnBindingError('TOOL_UNAVAILABLE');
        const settings = this.settings.get();
        this.observeSettings(settings);
        const state = this.noteVault.state;
        if (settings.writePermission !== 'propose' || !state.active || vaultId !== undefined && vaultId !== state.id) {
            throw new AssistantTurnBindingError('TOOL_UNAVAILABLE');
        }
        return { permissionEpoch: this.permissionEpoch, settings, vault: { generation: state.generation, id: state.id } };
    }
    async stageMainTockDriverProposal(input, facts, signal) {
        return this.persistStagedProposal(() => {
            const current = this.mainTockDriverFacts(signal, facts.vault.id);
            if (current.vault.generation !== facts.vault.generation
                || current.permissionEpoch !== facts.permissionEpoch
                || current.settings.provider !== facts.settings.provider
                || current.settings.model !== facts.settings.model)
                throw new AssistantTurnBindingError('STALE_TURN');
            return {
                vaultId: facts.vault.id,
                vaultGeneration: facts.vault.generation,
                destination: input.destination,
                operation: input.operation,
                ...(input.source === undefined ? {} : { source: input.source }),
                expectedTarget: input.expectedTarget,
                content: input.content,
                childInstanceId: MAIN_TOCKDRIVER_BINDING,
                turnId: MAIN_TOCKDRIVER_BINDING,
                requestId: MAIN_TOCKDRIVER_BINDING,
                provider: facts.settings.provider,
                model: facts.settings.model,
                writePermission: 'propose',
                permissionEpoch: facts.permissionEpoch,
            };
        });
    }
    async stageMainTockDriverWrite(args, signal) {
        const facts = this.mainTockDriverFacts(signal, args.vaultId);
        let source;
        let expectedTarget = { exists: false };
        if (args.operation === 'update') {
            const opened = await this.noteVault.openDocument(args.path, facts.vault, signal);
            if (opened.generation !== facts.vault.generation || opened.path !== args.path || !opened.digest.startsWith('sha256:')) {
                throw new Error('The Notes update source changed during staging.');
            }
            source = { relativePath: opened.path, identity: opened.revision, contentDigest: opened.digest.slice('sha256:'.length) };
            expectedTarget = { exists: true, identity: opened.revision };
        }
        const summary = await this.stageMainTockDriverProposal({
            content: args.content,
            destination: args.path,
            operation: args.operation,
            ...(source === undefined ? {} : { source }),
            expectedTarget,
        }, facts, signal);
        return publicTockDriverWriteResult(summary, { vaultId: facts.vault.id }, args.path, args.path.slice(args.path.lastIndexOf('/') + 1).replace(/\.(?:md|markdown)$/iu, ''), args.operation);
    }
    async organizeMainTockDriverCapture(args, signal) {
        const facts = this.mainTockDriverFacts(signal, args.vaultId);
        const opened = await this.noteVault.openDocument(args.path, facts.vault, signal);
        if (opened.generation !== facts.vault.generation || opened.path !== args.path || !opened.digest.startsWith('sha256:')) {
            throw new Error('The Inbox capture changed during staging.');
        }
        const organized = organizedCaptureContent(args.path, opened.content, new Date());
        if (new TextEncoder().encode(organized.content).byteLength > 1024 * 1024) {
            throw new Error('The organized note exceeds the safe staging limit.');
        }
        const summary = await this.stageMainTockDriverProposal({
            content: organized.content,
            destination: organized.destination,
            operation: 'create',
            source: { relativePath: opened.path, identity: opened.revision, contentDigest: opened.digest.slice('sha256:'.length) },
            expectedTarget: { exists: false },
        }, facts, signal);
        return publicTockDriverWriteResult(summary, { vaultId: facts.vault.id }, organized.destination, organized.title, 'create');
    }
    async stageBoundProposal(proposal) {
        proposal = structuredClone(proposal);
        const summary = await this.persistStagedProposal(() => {
            this.observeSettings(this.settings.get());
            if (!this.decisionAdmissionOpen || !this.turnBindings.isCurrentProposal({
                vaultId: proposal.vaultId,
                vaultGeneration: proposal.vaultGeneration,
                childInstanceId: proposal.childInstanceId,
                turnId: proposal.turnId,
                requestId: proposal.requestId,
                provider: proposal.provider,
                model: proposal.model,
                permission: proposal.writePermission,
                permissionEpoch: proposal.permissionEpoch,
            }))
                throw new AssistantTurnBindingError('STALE_TURN');
            return proposal;
        });
        const agent = this.turnBindings.agentForTurn(proposal.turnId);
        if (agent !== undefined) {
            if (this.proposalAgents.size >= 100)
                this.proposalAgents.clear();
            this.proposalAgents.set(summary.proposalId, agent);
        }
        return summary;
    }
    runProposalPersistence(run) {
        const store = this.proposalState;
        if (store === undefined)
            return Promise.reject(new Error('Assistant proposal state is unavailable.'));
        const operation = this.proposalPersistence.then(() => run(store));
        this.proposalPersistence = operation.then(() => undefined, () => undefined);
        return operation;
    }
    persistStagedProposal(input) {
        // Later persistence must observe rollback before it can serialize another stage.
        return this.runProposalPersistence(async (store) => {
            const summary = this.proposalQueue.stage(input());
            this.stagingProposals.add(summary.proposalId);
            try {
                await store.saveSerialized(this.proposalQueue.serialize(), this.permissionEpoch);
                return summary;
            }
            catch (error) {
                if (this.proposalQueue.list().some(proposal => proposal.proposalId === summary.proposalId)) {
                    this.proposalQueue.reject(summary.proposalId, 'Proposal storage failed.');
                }
                // A failed storage call may already have published. Withdraw it before
                // returning an error; later writes also serialize this corrected queue.
                await store.saveSerialized(this.proposalQueue.serialize(), this.permissionEpoch).catch(() => undefined);
                throw error;
            }
            finally {
                this.stagingProposals.delete(summary.proposalId);
            }
        });
    }
    persistProposalState() {
        // Capture state when this write starts, after earlier staging attempts settle.
        return this.runProposalPersistence(store => store.saveSerialized(this.proposalQueue.serialize(), this.permissionEpoch));
    }
    scheduleProposalPersistence() {
        if (this.proposalState === undefined)
            return;
        void this.persistProposalState().catch(() => undefined);
    }
    async restoredCreateTargetExists(proposal, signal) {
        const expectedVault = { id: proposal.vaultId, generation: proposal.vaultGeneration };
        const cursors = new Set();
        let cursor = null;
        for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
            const page = await this.noteVault.listTree({
                expectedVault,
                limit: 1_000,
                ...(cursor === null ? {} : { cursor }),
            }, signal);
            if (page.generation !== proposal.vaultGeneration
                || page.entries.some(entry => entry.path === proposal.destination))
                return true;
            if (page.complete && page.cursor === null)
                return false;
            if (page.cursor === null || cursors.has(page.cursor))
                return true;
            cursors.add(page.cursor);
            cursor = page.cursor;
        }
        return true;
    }
    async restoredProposalMismatch(proposal) {
        const state = this.noteVault.state;
        if (!state.active
            || state.id !== proposal.vaultId
            || state.generation !== proposal.vaultGeneration)
            return 'STALE_VAULT';
        const expectedVault = { id: proposal.vaultId, generation: proposal.vaultGeneration };
        const signal = new AbortController().signal;
        if (proposal.source !== undefined) {
            try {
                const source = await this.noteVault.openDocument(proposal.source.relativePath, expectedVault, signal);
                if (source.revision !== proposal.source.identity
                    || source.digest !== `sha256:${proposal.source.contentDigest}`)
                    return 'SOURCE_CHANGED';
            }
            catch {
                return 'SOURCE_CHANGED';
            }
        }
        if (proposal.operation === 'create') {
            try {
                if (await this.restoredCreateTargetExists(proposal, signal))
                    return 'TARGET_CHANGED';
            }
            catch {
                return 'TARGET_CHANGED';
            }
        }
        else {
            try {
                const target = await this.noteVault.openDocument(proposal.destination, expectedVault, signal);
                if (target.revision !== proposal.expectedTarget.identity)
                    return 'TARGET_CHANGED';
            }
            catch {
                return 'TARGET_CHANGED';
            }
        }
        const settings = this.settings.get();
        this.observeSettings(settings);
        if (settings.writePermission !== proposal.writePermission
            || this.permissionEpoch !== proposal.permissionEpoch)
            return 'PERMISSION_CHANGED';
        if (settings.provider !== proposal.provider || settings.model !== proposal.model) {
            return 'PROVIDER_MISMATCH';
        }
        const mainBinding = proposal.childInstanceId === MAIN_TOCKDRIVER_BINDING
            && proposal.turnId === MAIN_TOCKDRIVER_BINDING
            && proposal.requestId === MAIN_TOCKDRIVER_BINDING;
        if (mainBinding)
            return undefined;
        if (!this.turnBindings.isCurrentProposal({
            vaultId: proposal.vaultId,
            vaultGeneration: proposal.vaultGeneration,
            childInstanceId: proposal.childInstanceId,
            turnId: proposal.turnId,
            requestId: proposal.requestId,
            provider: proposal.provider,
            model: proposal.model,
            permission: proposal.writePermission,
            permissionEpoch: proposal.permissionEpoch,
        }))
            return 'TURN_MISMATCH';
        if (this.pennivoChild.active()?.instanceId !== proposal.childInstanceId)
            return 'CHILD_REPLACED';
        return undefined;
    }
    observeSettings(next) {
        const previous = this.observedSettings;
        const providerChanged = next.provider !== previous.provider || next.model !== previous.model;
        const permissionChanged = next.writePermission !== previous.writePermission;
        const aiSearchChanged = next.aiSearch !== previous.aiSearch;
        if (!providerChanged && !permissionChanged && !aiSearchChanged)
            return;
        this.observedSettings = { ...next };
        this.settingsAbort.abort(new Error('Assistant settings changed.'));
        this.settingsAbort = new AbortController();
        this.productionTurns.invalidateAll();
        if (providerChanged) {
            this.proposalQueue.invalidateProvider(next.provider, next.model);
            this.scheduleProposalPersistence();
            this.turnBindings.invalidateProvider(next.provider, next.model);
        }
        if (permissionChanged) {
            this.permissionEpoch += 1;
            this.proposalQueue.invalidatePermission(next.writePermission, this.permissionEpoch);
            this.scheduleProposalPersistence();
            this.turnBindings.invalidatePermission(next.writePermission, this.permissionEpoch);
            this.quiesceChild();
        }
        this.syncMainTockDriverTools();
    }
    quiesceChild() {
        const previous = this.vaultBarrier;
        const stopping = this.pennivoChild.stop();
        const quiescence = Promise.all([previous, stopping]).then(() => undefined);
        this.vaultBarrier = quiescence;
        return quiescence;
    }
    assertCurrentChildBinding(binding) {
        const state = this.noteVault.state;
        const settings = this.settings.get();
        this.observeSettings(settings);
        if (!state.active
            || state.id !== binding.vaultId
            || state.generation !== binding.vaultGeneration
            || settings.writePermission !== binding.writePermission)
            throw new AssistantTurnBindingError('STALE_TURN');
    }
    async bindProductionTurn(agent, _turn, messageId, signal) {
        this.observeSettings(this.settings.get());
        try {
            await this.vaultBarrier;
        }
        catch {
            throw new AssistantTurnBindingError('STALE_TURN');
        }
        if (signal.aborted || this.agents.get(agent.id) !== agent || agent.status !== 'running') {
            throw new AssistantTurnBindingError('STALE_TURN');
        }
        const settings = this.settings.get();
        const vault = this.noteVault.state;
        if (!vault.active)
            throw new AssistantTurnBindingError('STALE_TURN');
        const child = await this.pennivoChild.ensure({
            vaultId: vault.id,
            vaultGeneration: vault.generation,
            writePermission: settings.writePermission,
        });
        const currentSettings = this.settings.get();
        this.observeSettings(currentSettings);
        const currentVault = this.noteVault.state;
        if (signal.aborted
            || this.agents.get(agent.id) !== agent
            || agent.status !== 'running'
            || currentSettings.provider !== settings.provider
            || currentSettings.model !== settings.model
            || currentSettings.writePermission !== settings.writePermission
            || !currentVault.active
            || currentVault.id !== vault.id
            || currentVault.generation !== vault.generation
            || child.binding.vaultId !== vault.id
            || child.binding.vaultGeneration !== vault.generation
            || child.binding.writePermission !== settings.writePermission)
            throw new AssistantTurnBindingError('STALE_TURN');
        const allowedTools = [
            ...REVIEWED_PENNIVO_READ_TOOLS.filter(tool => tool !== 'list_workspaces'),
            'notes_search',
            'notes_read',
            ...(settings.writePermission === 'propose'
                ? ['create_file', 'write_file', 'notes_stage_write', 'notes_organize_capture']
                : []),
        ];
        return {
            lease: this.bindAgentTurn({
                agent,
                turnId: messageId,
                requestId: messageId,
                childInstanceId: child.instanceId,
                vaultId: vault.id,
                vaultGeneration: vault.generation,
                allowedTools,
                signal,
                requestModelOverride: true,
            }),
        };
    }
    productionRequestConfig(agent, _turn, signal, config) {
        this.observeSettings(this.settings.get());
        if (signal.aborted)
            throw new AssistantTurnBindingError('STALE_TURN');
        const binding = this.turnBindings.current(agent);
        const settings = this.settings.get();
        const child = this.pennivoChild.active();
        const vault = this.noteVault.state;
        if (binding.provider !== settings.provider
            || binding.model !== settings.model
            || binding.permission !== settings.writePermission
            || binding.permissionEpoch !== this.permissionEpoch
            || child === null
            || child.instanceId !== binding.readBinding.childInstanceId
            || child.binding.vaultId !== binding.readBinding.vaultId
            || child.binding.vaultGeneration !== binding.readBinding.vaultGeneration
            || child.binding.writePermission !== binding.permission
            || !vault.active
            || vault.id !== binding.readBinding.vaultId
            || vault.generation !== binding.readBinding.vaultGeneration)
            throw new AssistantTurnBindingError('STALE_TURN');
        return { ...config, provider: settings.provider, model: settings.model };
    }
    currentSettings() {
        const current = this.settings.get();
        this.observeSettings(current);
        return { ...current };
    }
    rememberSearchCandidates(request, vaultId, matches) {
        const key = searchCandidateMapKey(vaultId, request.vaultGeneration, request);
        this.searchCandidateMaps.delete(key);
        this.searchCandidateMaps.set(key, Object.freeze({
            candidates: new Set(matches.map(answerCandidateKey)),
            mode: request.mode,
            requestKey: searchRequestKey(request),
            vaultGeneration: request.vaultGeneration,
            vaultId,
        }));
        while (this.searchCandidateMaps.size > MAX_SEARCH_CANDIDATE_MAPS) {
            const oldest = this.searchCandidateMaps.keys().next().value;
            if (oldest === undefined)
                break;
            this.searchCandidateMaps.delete(oldest);
        }
    }
    async searchIntelligence(request, signal) {
        const settings = this.currentSettings();
        if ((settings.aiSearch ?? 'on-demand') === 'off')
            return { status: 'disabled', matches: [] };
        const vault = this.noteVault.state;
        if (!vault.active || vault.generation !== request.vaultGeneration)
            return { status: 'error', matches: [] };
        const isCurrent = (current) => {
            const currentVault = this.noteVault.state;
            const currentSettings = this.settings.get();
            return current.vaultGeneration === request.vaultGeneration
                && currentVault.active
                && currentVault.id === vault.id
                && currentVault.generation === vault.generation
                && currentSettings.provider === settings.provider
                && currentSettings.model === settings.model
                && currentSettings.aiSearch === settings.aiSearch;
        };
        const result = await expandAndSearch(this.llm, request, settings.provider, settings.model, async (searchRequest, searchSignal) => {
            const result = await this.noteVault.search(searchRequest, {
                id: vault.id,
                generation: vault.generation,
            }, searchSignal);
            if (result.generation !== vault.generation)
                throw new Error('Search vault changed.');
            return result;
        }, signal, isCurrent);
        if (result.status === 'applied' && (signal.aborted || !isCurrent({ vaultGeneration: request.vaultGeneration }))) {
            return { status: 'cancelled', matches: [] };
        }
        if (result.status === 'applied')
            this.rememberSearchCandidates(request, vault.id, result.matches);
        return result;
    }
    async quickAnswer(request, signal) {
        const settings = this.currentSettings();
        if ((settings.aiSearch ?? 'on-demand') === 'off')
            return { status: 'disabled', answer: '', citations: [] };
        const vault = this.noteVault.state;
        if (!vault.active || vault.generation !== request.vaultGeneration)
            return { status: 'error', answer: '', citations: [] };
        const mode = request.mode ?? 'query';
        const isCurrent = (current) => {
            const currentVault = this.noteVault.state;
            const currentSettings = this.settings.get();
            return current.vaultGeneration === request.vaultGeneration
                && currentVault.active
                && currentVault.id === vault.id
                && currentVault.generation === vault.generation
                && currentSettings.provider === settings.provider
                && currentSettings.model === settings.model
                && currentSettings.aiSearch === settings.aiSearch;
        };
        if (request.candidates.some(candidate => typeof candidate.revision !== 'string' || candidate.revision.length === 0)) {
            return { status: 'no-evidence', answer: '', citations: [] };
        }
        let exactMatches;
        try {
            const exact = await this.noteVault.search({
                mode,
                query: request.query,
                limit: 100,
                ...(request.directory === undefined ? {} : { directory: request.directory }),
                ...(request.modifiedFrom === undefined ? {} : { modifiedFrom: request.modifiedFrom }),
                ...(request.modifiedTo === undefined ? {} : { modifiedTo: request.modifiedTo }),
                ...(request.titleOnly === undefined ? {} : { titleOnly: request.titleOnly }),
            }, { id: vault.id, generation: vault.generation }, signal);
            exactMatches = exact.matches;
        }
        catch {
            if (signal.aborted || !isCurrent({ vaultGeneration: request.vaultGeneration })) {
                return { status: 'cancelled', answer: '', citations: [] };
            }
            return { status: 'error', answer: '', citations: [] };
        }
        if (signal.aborted || !isCurrent({ vaultGeneration: request.vaultGeneration })) {
            return { status: 'cancelled', answer: '', citations: [] };
        }
        const requestKey = searchRequestKey({ ...request, mode });
        const cached = this.searchCandidateMaps.get(searchCandidateMapKey(vault.id, vault.generation, { ...request, mode }));
        const relatedKeys = cached !== undefined
            && cached.vaultId === vault.id
            && cached.vaultGeneration === vault.generation
            && cached.mode === mode
            && cached.requestKey === requestKey
            ? cached.candidates
            : undefined;
        const exactKeys = new Set(exactMatches.map(answerCandidateKey));
        for (const key of relatedKeys ?? [])
            exactKeys.add(key);
        if (request.candidates.some(candidate => !exactKeys.has(answerCandidateKey(candidate)))) {
            return { status: 'no-evidence', answer: '', citations: [] };
        }
        return await answerSearchQuery(this.llm, request, settings.provider, settings.model, async (path) => {
            const result = await this.noteVault.read({ path }, { id: vault.id, generation: vault.generation }, signal);
            if (result.generation !== vault.generation || result.path !== path)
                throw new Error('Search vault changed.');
            return result;
        }, signal, isCurrent);
    }
    async saveSettings(settings) {
        await this.settings.replace(settings);
        this.observeSettings(this.settings.get());
        await this.proposalPersistence;
    }
    stageProposal(input) {
        return this.stageBoundProposal(input);
    }
    async listProposals() {
        await this.persistProposalState();
        const proposals = this.proposalQueue.list().filter(proposal => !this.stagingProposals.has(proposal.proposalId));
        const pending = new Set(proposals.map(proposal => proposal.proposalId));
        for (const proposalId of this.proposalAgents.keys()) {
            if (!pending.has(proposalId))
                this.proposalAgents.delete(proposalId);
        }
        return proposals;
    }
    async invalidateProposals(context) {
        const invalidated = this.proposalQueue.invalidateMismatched(context);
        await this.persistProposalState();
        return invalidated;
    }
    async ensurePennivoChild(binding) {
        await this.vaultBarrier;
        this.assertCurrentChildBinding(binding);
        const info = await this.pennivoChild.ensure(binding);
        await this.vaultBarrier;
        this.assertCurrentChildBinding(binding);
        if (info.binding.vaultId !== binding.vaultId
            || info.binding.vaultGeneration !== binding.vaultGeneration
            || info.binding.writePermission !== binding.writePermission)
            throw new AssistantTurnBindingError('STALE_TURN');
        return info;
    }
    async listPennivoTools(binding) {
        await this.vaultBarrier;
        this.assertCurrentChildBinding(binding);
        const tools = await this.pennivoChild.listTools(binding);
        await this.vaultBarrier;
        this.assertCurrentChildBinding(binding);
        return tools;
    }
    stopPennivoChild() {
        return this.quiesceChild();
    }
    activePennivoChild() {
        return this.pennivoChild.active();
    }
    approveProposal(proposalId, signal) {
        if (this.stagingProposals.has(proposalId))
            return Promise.reject(new Error('The proposal is still being saved.'));
        if (!this.decisionAdmissionOpen) {
            return Promise.reject(new Error('The assistant is unloading.'));
        }
        this.observeSettings(this.settings.get());
        const settingsSignal = this.settingsAbort.signal;
        const childSignal = this.childAbort.signal;
        const proposal = this.proposalQueue.list().find(candidate => candidate.proposalId === proposalId);
        const executor = new ProposalApprovalExecutor(this.proposalQueue, this.noteVault, () => {
            const state = this.noteVault.state;
            const settings = this.settings.get();
            this.observeSettings(settings);
            const mainBinding = proposal?.childInstanceId === MAIN_TOCKDRIVER_BINDING;
            return {
                vaultId: state.active ? state.id : 'inactive-vault',
                vaultGeneration: state.generation,
                childInstanceId: mainBinding ? MAIN_TOCKDRIVER_BINDING : this.pennivoChild.active()?.instanceId ?? 'missing-child',
                turnId: mainBinding ? MAIN_TOCKDRIVER_BINDING : proposal?.turnId ?? 'missing-turn',
                requestId: mainBinding ? MAIN_TOCKDRIVER_BINDING : proposal?.requestId ?? 'missing-request',
                provider: settings.provider,
                model: settings.model,
                writePermission: settings.writePermission,
                permissionEpoch: this.permissionEpoch,
            };
        }, () => this.persistProposalState());
        const decisionSignal = proposal?.childInstanceId === MAIN_TOCKDRIVER_BINDING
            ? AbortSignal.any([signal, settingsSignal])
            : AbortSignal.any([signal, settingsSignal, childSignal]);
        const task = executor.approve(proposalId, decisionSignal).then(result => {
            const agent = this.proposalAgents.get(proposalId);
            this.proposalAgents.delete(proposalId);
            if (agent !== undefined && !decisionSignal.aborted) {
                try {
                    this.continueBoundAgent(agent, {
                        mode: 'followup',
                        text: `TockTutor write proposal ${proposalId} was approved with status ${result.status}.`,
                    }, decisionSignal);
                }
                catch { /* A stale originating Agent does not roll back an approved vault write. */ }
            }
            return result;
        });
        this.decisionTasks.add(task);
        return task.finally(() => { this.decisionTasks.delete(task); });
    }
    rejectProposal(proposalId, reason) {
        if (this.stagingProposals.has(proposalId))
            return Promise.reject(new Error('The proposal is still being saved.'));
        if (!this.decisionAdmissionOpen) {
            return Promise.reject(new Error('The assistant is unloading.'));
        }
        const task = (async () => {
            const result = this.proposalQueue.reject(proposalId, reason);
            await this.persistProposalState();
            const agent = this.proposalAgents.get(proposalId);
            this.proposalAgents.delete(proposalId);
            if (agent !== undefined) {
                try {
                    this.continueBoundAgent(agent, {
                        mode: 'followup',
                        text: `TockTutor write proposal ${proposalId} was rejected by the user.`,
                    }, new AbortController().signal);
                }
                catch { /* A stale originating Agent has nothing left to resume. */ }
            }
            return result;
        })();
        this.decisionTasks.add(task);
        return task.finally(() => { this.decisionTasks.delete(task); });
    }
    async proposalAudit() {
        await this.proposalPersistence;
        return this.proposalQueue.audit();
    }
    async proposalAuditStatus() {
        await this.proposalPersistence;
        return this.proposalQueue.auditStatus();
    }
}
export default NoteAssistant;
//# sourceMappingURL=index.js.map