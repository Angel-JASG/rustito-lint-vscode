declare function require(name: string): any;

const cp: any = require("child_process");
const path: any = require("path");
import * as vscode from "vscode";

interface Finding {
  rule: string;
  severity: string;
  message: string;
  line: number;
  col: number;
  length: number;
  hint?: string;
}

interface ParseError {
  line: number;
  col: number;
  message: string;
}

interface Report {
  contract_version: number;
  ok: boolean;
  file: string;
  parse_error: ParseError | null;
  findings: Finding[];
}

let collection: vscode.DiagnosticCollection;

export function activate(context: vscode.ExtensionContext): void {
  collection = vscode.languages.createDiagnosticCollection("ritolint");
  context.subscriptions.push(collection);

  context.subscriptions.push(
    vscode.commands.registerCommand("rustito.lint.file", () => {
      const editor = vscode.window.activeTextEditor;
      if (editor && editor.document.languageId === "rustito") {
        lint(editor.document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      if (document.languageId === "rustito") {
        lint(document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId === "rustito") {
        lint(document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.workspace.onDidCloseTextDocument((document) => {
      collection.delete(document.uri);
    }),
  );

  for (const document of vscode.workspace.textDocuments) {
    if (document.languageId === "rustito") {
      lint(document);
    }
  }
}

export function deactivate(): void {
  collection?.dispose();
}

function lint(document: vscode.TextDocument): void {
  if (document.isUntitled) {
    return;
  }
  const configured = vscode.workspace
    .getConfiguration("rustito.lint")
    .get<string>("path", "ritolint");
  const binary = configured.trim().length > 0 ? configured : "ritolint";
  const strict = vscode.workspace
    .getConfiguration("rustito.lint")
    .get<boolean>("strict", false);

  const args = [document.uri.fsPath, "--json"];
  if (strict) {
    args.push("--strict");
  }

  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  const cwd = folder ? folder.uri.fsPath : path.dirname(document.uri.fsPath);

  cp.execFile(
    binary,
    args,
    { cwd, maxBuffer: 8 * 1024 * 1024 },
    (error: any, stdout: string, stderr: string) => {
      if (error && error.code === "ENOENT") {
        collection.clear();
        void vscode.window.showErrorMessage(
          `No encuentro "${binary}". Instala ritolint, anade su carpeta a PATH o configura "rustito.lint.path".`,
        );
        return;
      }

      const text = stdout.trim();
      if (text.length === 0) {
        collection.clear();
        if (stderr.trim().length > 0) {
          void vscode.window.showWarningMessage(
            `ritolint no devolvio JSON: ${stderr.trim()}`,
          );
        }
        return;
      }

      let report: Report;
      try {
        report = JSON.parse(text) as Report;
      } catch {
        collection.clear();
        void vscode.window.showWarningMessage(
          "ritolint devolvio una salida que no es JSON.",
        );
        return;
      }

      publish(document, report);
    },
  );
}

function publish(document: vscode.TextDocument, report: Report): void {
  const diagnostics: vscode.Diagnostic[] = [];

  if (report.parse_error) {
    const error = report.parse_error;
    const line = Math.max(error.line - 1, 0);
    const col = Math.max(error.col - 1, 0);
    const range = new vscode.Range(line, col, line, col + 1);
    const diagnostic = new vscode.Diagnostic(
      range,
      error.message,
      vscode.DiagnosticSeverity.Error,
    );
    diagnostic.source = "ritolint";
    diagnostics.push(diagnostic);
  } else {
    for (const finding of report.findings) {
      const line = Math.max(finding.line - 1, 0);
      const col = Math.max(finding.col - 1, 0);
      const length = Math.max(finding.length, 1);
      const range = new vscode.Range(line, col, line, col + length);
      const severity =
        finding.severity === "error"
          ? vscode.DiagnosticSeverity.Error
          : vscode.DiagnosticSeverity.Warning;
      const message = finding.hint
        ? `${finding.message} (${finding.hint})`
        : finding.message;
      const diagnostic = new vscode.Diagnostic(range, message, severity);
      diagnostic.source = "ritolint";
      diagnostic.code = finding.rule;
      diagnostics.push(diagnostic);
    }
  }

  collection.set(document.uri, diagnostics);
}
