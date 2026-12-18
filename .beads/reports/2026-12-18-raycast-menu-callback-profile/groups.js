export function classifyMenuSample(frames) {
  if (!frames.length) throw Error('Sample has no frames')
  const app=new Set(frames.filter(f=>f.binaryName==='AppKit').map(f=>f.name))
  const status=[...app].some(n=>/^[-+]\[NS(?:SceneStatusItem|StatusItem(?:Scene)?|StatusBar(?:Button(?:Cell)?|Window)?)(?:\(| )/u.test(n))
  const commit=frames.some(f=>f.binaryName==='QuartzCore'&&f.name==='CA::Transaction::commit()')
  const scene=['-[NSSceneStatusItem _connectScene:]','-[NSStatusBar(NSInternal) _connectScene:]','-[NSStatusItemScene initWithSession:connectionOptions:]'].some(k=>app.has(k))
  const replica=app.has('-[NSStatusItem _redrawReplicantSnapshot:sourceView:]')
  const button=app.has('-[NSStatusBarButtonCell drawWithFrame:inView:]')
  const work=button?'button':replica?'replica':scene?'scene':status?'status':commit?'commit':'other'
  const routes=[]
  if(scene) routes.push('connect')
  if(app.has('-[NSSceneStatusItem scene:didUpdateSettings:]')) routes.push('settings')
  if(app.has('-[NSStatusItem _updateReplicantsUnlessMenuIsTracking:]')) routes.push('timer')
  if(commit) routes.push('commit')
  const route=button||replica?(routes.length>1?'multiple':routes[0]??'other'):'none'
  const image=[...app].some(n=>n.endsWith(' drawImage:withFrame:inView:]'))
  const title=[...app].some(n=>n.endsWith(' drawTitle:withFrame:inView:]')||n.endsWith(' _configureAndDrawTitleWithCellFrame:controlView:]'))
  const content=button?(image&&title?'multiple':image?'image':title?'title':'other'):'none'
  return {work,route,content,replica,scene,status,commit}
}
export function sampleBand({pid,tid,start,end,time,owner,main,running,prior}) {
  if(pid!==owner||tid!==main||!running||time<start-prior||time>=end)return null
  return time<start?'before':'window'
}
