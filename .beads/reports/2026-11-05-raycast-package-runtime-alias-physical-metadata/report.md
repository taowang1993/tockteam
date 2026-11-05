# Runtime Alias and Terminal Metadata

The single original-runtime metadata pass succeeded. All 18,831 aliases matched their expected seven-field identities and literal link bytes; all 18,831 explicit terminal requests matched their expected identities and kinds. The requests covered 4,856 distinct terminals and 1,783,562 literal bytes. Driver and independent caller both exited successfully with empty stderr.

## Verification

Before original-runtime witness I/O, the driver consumed the accepted own request plan once: 896 files, 28,037,939 bytes, and 59,570 rows. It validated every request, source and terminal path, ancestor union, helper limit, expected cost, and projected output size before writing the source-started marker. Literal targets were comparison data; query paths came from explicit root-qualified descriptors. C0 and DEL were excluded.

Logical attempts and completions agreed: 75,324 leaf lstat operations, 18,831 readlinks, 37,662 guard calls, 795,714 ancestor lstat operations, and 37,662 repository realpath operations. Each guard covered at most 24 directories. Targets were checked for every alias.

The new output has 971 files (30,354,707 bytes): 927 shards, 39 indexes, two catalogs, and three controls. Its 59,570 rows contain 40,739 directory expectations and 18,831 observation rows. Wire bytes total 29,759,054, with SHA-256 e530e129e9293968eb0e9ddcd2556e73717bb2a1e4ae0d91f35907774f338083. Directory wire bytes were 10,467,246 and request bytes 19,291,808, exactly matching preflight. The combined upper bound of 29,771,139 bytes was established before source I/O.

The independent caller verified all 971 own output files, identities, exact names, wire, ancestor unions, costs, observation tuples, and literal digests. It projected the accepted input wire as 27,492,588 bytes with SHA-256 0f3bcf8d2d55ca32c4786b23bb899804656eb6de1a03cccce0f3cc32b794cc49. It did not rescan original sources or independently recompute alias semantics or physical chains. Root joined ten small controls and independently decoded and hashed four complete native streams. Root and the independent strong reviewer passed code simplification, security and hardening, and performance optimization reviews before and after execution.

## Scope and Remaining Work

The new source claim is individual alias-literal and terminal-metadata correspondence, attested by the pinned driver. Directory rows remain expected metadata. Physical-chain closure, whole-tree authentication, provenance, copy eligibility, packaging, ownership, and full-goal completion remain false. Regular runtime body hashes and copies remain zero; the replacement app is unbuilt. The 735.324 ms pause remains open, and the full 37-group, 131-clause scope with exactly three exclusions and approved extras remains incomplete.

The 180-second deadline starts after trusted bootstrap and limits acceptance; it makes no worst-case time, heap, atomicity, or native syscall promise. Source freshness and aggregate output bounds were corrected before the first original-source pass. A separate memory serialization budget guard stopped before writes; it was not a source or test failure. There was no actual source failure or retry.

This report is prepared for publication with 44 versioned evidence files and 54 export files. Preparation is not publication success. Three flat controls are byte-identical copies of authenticated own controls, with original and copy pins recorded. Next work is runtime body selection, hashing, copying, and packaging.
