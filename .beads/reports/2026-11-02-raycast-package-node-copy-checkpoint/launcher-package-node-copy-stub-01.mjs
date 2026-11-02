export function createNodeTreeCopyPorts() {
 return Object.freeze({directory(){},file(){throw new Error('File copying is not implemented')},symlink(){throw new Error('Link copying is not implemented')},finish(){return Object.freeze({provisional:true})}})
}
