declare function require(name: string): any;

const cp: any = require("child_process");
const fs: any = require("fs");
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
let extensionPath = "";

export function activate(context: vscode.ExtensionContext): void {
  extensionPath = context.extensionUri.fsPath;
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

function resolveBinary(): string {
  const configured = vscode.workspace
    .getConfiguration("rustito.lint")
    .get<string>("path", "")
    .trim();
  if (configured.length > 0) {
    return configured;
  }
  const bundled = path.join(extensionPath, "bin", "ritolint");
  if (fs.existsSync(bundled)) {
    return bundled;
  }
  return "ritolint";
}

function lint(document: vscode.TextDocument): void {
  if (!vscode.workspace.isTrusted) {
    collection.delete(document.uri);
    return;
  }

  const binary = resolveBinary();
  const strict = vscode.workspace
    .getConfiguration("rustito.lint")
    .get<boolean>("strict", false);

  const text = document.getText();
  if (text.length > 65536) {
    collection.delete(document.uri);
    void vscode.window.showWarningMessage(
      "El archivo supera el limite de 65536 caracteres de ritolint.",
    );
    return;
  }

  const args = ["-", "--json"];
  if (strict) {
    args.push("--strict");
  }

  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  const cwd = folder ? folder.uri.fsPath : path.dirname(document.uri.fsPath);

  let stdout = "";
  let stderr = "";
  let finished = false;

  const child = cp.spawn(binary, args, { cwd });
  child.stdout.on("data", (chunk: any) => {
    if (stdout.length < 8 * 1024 * 1024) {
      stdout += chunk.toString();
    }
  });
  child.stderr.on("data", (chunk: any) => {
    if (stderr.length < 64 * 1024) {
      stderr += chunk.toString();
    }
  });
  child.on("error", (error: any) => {
    if (finished) {
      return;
    }
    finished = true;
    collection.delete(document.uri);
    if (error && error.code === "ENOENT") {
      void vscode.window.showErrorMessage(
        `No encuentro "${binary}". Configura "rustito.lint.path" con la ruta al binario ritolint.`,
      );
    } else {
      void vscode.window.showWarningMessage(
        `No se pudo ejecutar ritolint: ${String(error)}`,
      );
    }
  });
  child.on("close", (code: number | null) => {
    if (finished) {
      return;
    }
    finished = true;
    handleOutput(document, stdout, stderr, code);
  });
  child.stdin.on("error", () => {
    // El proceso puede cerrar stdin antes de que terminemos de escribir.
  });
  child.stdin.end(text);
}

function handleOutput(
  document: vscode.TextDocument,
  stdout: string,
  stderr: string,
  code: number | null,
): void {
  const text = stdout.trim();
  if (text.length === 0) {
    collection.delete(document.uri);
    if (stderr.trim().length > 0) {
      void vscode.window.showWarningMessage(
        `ritolint no devolvio JSON: ${stderr.trim()}`,
      );
    } else if (code !== null && code > 1) {
      void vscode.window.showWarningMessage(
        `ritolint termino con codigo ${code} sin salida.`,
      );
    }
    return;
  }

  let report: Report;
  try {
    report = JSON.parse(text) as Report;
  } catch {
    collection.delete(document.uri);
    void vscode.window.showWarningMessage(
      "ritolint devolvio una salida que no es JSON.",
    );
    return;
  }

  if (report.contract_version !== 1 || !Array.isArray(report.findings)) {
    collection.delete(document.uri);
    void vscode.window.showWarningMessage(
      "ritolint devolvio un contrato JSON que esta extension no entiende.",
    );
    return;
  }

  publish(document, report);
}

function positiveInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : fallback;
}

function clampPosition(
  document: vscode.TextDocument,
  line: unknown,
  col: unknown,
): { line: number; col: number; maxCol: number } {
  const maxLine = Math.max(document.lineCount - 1, 0);
  const safeLine = Math.min(positiveInt(line, 1) - 1, maxLine);
  const maxCol = document.lineAt(safeLine).text.length;
  const safeCol = Math.min(positiveInt(col, 1) - 1, maxCol);
  return { line: safeLine, col: safeCol, maxCol };
}

function publish(document: vscode.TextDocument, report: Report): void {
  const diagnostics: vscode.Diagnostic[] = [];

  if (report.parse_error) {
    const error = report.parse_error;
    const { line, col, maxCol } = clampPosition(document, error.line, error.col);
    const end = Math.min(col + 1, maxCol);
    const range = new vscode.Range(line, col, line, end);
    const diagnostic = new vscode.Diagnostic(
      range,
      String(error.message ?? ""),
      vscode.DiagnosticSeverity.Error,
    );
    diagnostic.source = "ritolint";
    diagnostics.push(diagnostic);
  } else {
    for (const finding of report.findings) {
      if (!finding || typeof finding !== "object") {
        continue;
      }
      const { line, col, maxCol } = clampPosition(
        document,
        finding.line,
        finding.col,
      );
      const requested = positiveInt(finding.length, 1);
      const end = Math.min(col + requested, maxCol);
      const range = new vscode.Range(line, col, line, end);
      const severity =
        finding.severity === "error"
          ? vscode.DiagnosticSeverity.Error
          : vscode.DiagnosticSeverity.Warning;
      const hint = typeof finding.hint === "string" ? finding.hint : "";
      const text = String(finding.message ?? "");
      const message = hint.length > 0 ? `${text} (${hint})` : text;
      const diagnostic = new vscode.Diagnostic(range, message, severity);
      diagnostic.source = "ritolint";
      diagnostic.code = String(finding.rule ?? "unknown");
      diagnostics.push(diagnostic);
    }
  }

  collection.set(document.uri, diagnostics);
}
