export declare const SELECTED_TEXT: string
export declare const INITIAL_VALUE: string
export declare const PASTE_TEXT: string

export declare function ownedExternalReceiverFiles(options: {
  readonly profileRoot: string
  readonly nonce: string
}): Map<'package.json' | 'main.cjs' | 'receiver.html', string>
