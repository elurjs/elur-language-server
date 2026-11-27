/**
 * provider.ts — Diagnostics provider for the LSP server.
 */

import type { Connection, TextDocuments } from "vscode-languageserver/node";
import type { TextDocument } from "vscode-languageserver-textdocument";
import { Diagnostic, DiagnosticSeverity } from "vscode-languageserver/node";
import { scanDiagnostics, maskUiRegions, type TextDiagnostic } from "./rules.js";
import { findTemplateRegions } from "../template/detector.js";
import { scanUiRegionDiagnostics, type UiDiagnostic } from "../ui/diagnostics.js";
import { getConfig } from "../utils/config.js";

const SUPPORTED_LANGUAGES = new Set([
  "javascript", "typescript", "javascriptreact", "typescriptreact",
]);

export function registerDiagnostics(
  connection: Connection,
  documents: TextDocuments<TextDocument>,
): () => void {
  function validate(document: TextDocument): void {
    if (!SUPPORTED_LANGUAGES.has(document.languageId)) return;
    const scheme = document.uri.startsWith("file:") ? "file"
      : document.uri.startsWith("untitled:") ? "untitled"
        : "other";
    if (scheme !== "file" && scheme !== "untitled") return;

    const config = getConfig();

    if (!config.enableDiagnostics) {
      connection.sendDiagnostics({ uri: document.uri, diagnostics: [] });
      return;
    }

    const text = document.getText();
    const regions = findTemplateRegions(text, 2, config.templateTags);
    const uiRegions = regions.filter((r) => r.tag === "ui");

    if (!text.includes("@") && uiRegions.length === 0) {
      connection.sendDiagnostics({ uri: document.uri, diagnostics: [] });
      return;
    }

    const rawDiags = scanDiagnostics(maskUiRegions(text, regions), config.enableStyleHints);
    const rawUiDiags: UiDiagnostic[] = uiRegions.flatMap((r) =>
      scanUiRegionDiagnostics(r.inner, r.innerStart, config.enableStyleHints));

    const diagnostics: Diagnostic[] = rawDiags.map((d: TextDiagnostic) => {
      const severity = d.severity === "information"
        ? DiagnosticSeverity.Information
        : DiagnosticSeverity.Warning;

      return {
        severity,
        code: d.code,
        message: d.message,
        source: "elur",
        range: {
          start: document.positionAt(d.range.start),
          end: document.positionAt(d.range.end),
        },
        data: d.data,
      };
    });

    for (const d of rawUiDiags) {
      diagnostics.push({
        severity: d.severity === "information"
          ? DiagnosticSeverity.Information
          : DiagnosticSeverity.Warning,
        code: d.code,
        message: d.message,
        source: "elur",
        range: {
          start: document.positionAt(d.range.start),
          end: document.positionAt(d.range.end),
        },
        data: { code: d.code, uiFixes: d.fixes ?? [] },
      });
    }

    connection.sendDiagnostics({ uri: document.uri, diagnostics });
  }

  documents.onDidOpen((e) => validate(e.document));
  documents.onDidChangeContent((e) => validate(e.document));
  documents.onDidClose((e) => {
    connection.sendDiagnostics({ uri: e.document.uri, diagnostics: [] });
  });

  // Return a revalidation function for the server to call when
  // configuration changes (e.g. enableDiagnostics toggled).
  return () => {
    documents.all().forEach(validate);
  };
}
