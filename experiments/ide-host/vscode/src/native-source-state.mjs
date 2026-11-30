function visibleSourceEditor(vscode) {
  const active = vscode.window.activeTextEditor;
  const visible = Array.isArray(vscode.window.visibleTextEditors)
    ? vscode.window.visibleTextEditors.filter(editor => editor?.document)
    : [];
  if (visible.length === 0) return active;
  const activeUri = active?.document?.uri?.toString?.();
  const activeVisible = visible.find(editor =>
    editor.document === active?.document ||
    (activeUri && editor.document.uri?.toString?.() === activeUri));
  if (activeVisible) return activeVisible;
  return visible.find(editor => editor.viewColumn === vscode.ViewColumn.One) ?? visible[0];
}

export function registerNativeSourceState(vscode, context) {
  let sourceEditor;
  let nativeShellBridgeSeen = false;
  let nativeShellSourceUri = null;

  // The Theia shell is authoritative when its native Source bridge is present.
  // A delayed VS Code-compatible editor event must not replace that Source URI.
  const sourceEditorListener = vscode.window.onDidChangeActiveTextEditor(editor => {
    if (!editor?.document) return;
    const uri = editor.document.uri?.toString?.();
    if (nativeShellBridgeSeen && uri && uri !== nativeShellSourceUri) return;
    sourceEditor = editor;
  });
  context.subscriptions.push(sourceEditorListener);

  const nativeSourceActivated = vscode.commands.registerCommand(
    "skillStudio.internal.nativeSourceActivated", async uriValue => {
      const uri = typeof uriValue === "string"
        ? vscode.Uri.parse(uriValue) : uriValue;
      const uriKey = uri?.toString?.();
      if (!uriKey) return false;
      // Never reopen from disk as a fallback: that could discard a dirty
      // document if the extension-host projection has not registered it yet.
      const document = (vscode.workspace.textDocuments ?? []).find(item =>
        item.uri?.toString?.() === uriKey);
      if (!document) return false;
      nativeShellBridgeSeen = true;
      nativeShellSourceUri = uriKey;
      const editor = (vscode.window.visibleTextEditors ?? []).find(item =>
        item.document === document || item.document?.uri?.toString?.() === uriKey);
      sourceEditor = editor ?? { document };
      return true;
    }
  );
  context.subscriptions.push(nativeSourceActivated);

  const nativeSourceDiagnostics = vscode.commands.registerCommand(
    "skillStudio.internal.nativeSourceDiagnostics", () => {
      const documentState = document => document ? {
        uri:document.uri?.toString?.()??null,
        version:document.version??null,
        dirty:document.isDirty??null,
        closed:document.isClosed??false
      } : null;
      const editorState = editor => editor?.document ? {
        ...documentState(editor.document),
        viewColumn:editor.viewColumn??null,
        selection:editor.selection ? String(editor.selection) : null
      } : null;
      const current = sourceEditor ?? visibleSourceEditor(vscode);
      return {
        nativeShellBridgeSeen,
        nativeShellSourceUri,
        sourceEditor:editorState(current),
        activeTextEditor:editorState(vscode.window.activeTextEditor),
        visibleTextEditors:(vscode.window.visibleTextEditors??[]).map(editorState)
      };
    }
  );
  context.subscriptions.push(nativeSourceDiagnostics);

  return {
    restore() {
      const editor = visibleSourceEditor(vscode);
      if (editor) sourceEditor = editor;
      // No startup mode restoration: native Source is always the default.
      return Promise.resolve(false);
    },
  };
}
