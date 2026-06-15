import { XMLParser } from "fast-xml-parser";
import type { Bounds } from "../domain/types.js";

export type UiNode = {
  text?: string;
  resourceId?: string;
  className?: string;
  contentDesc?: string;
  bounds?: Bounds;
  clickable: boolean;
  enabled: boolean;
  selected: boolean;
};

export type NodeSelector = {
  text?: string;
  resourceId?: string;
  contentDesc?: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  allowBooleanAttributes: true
});

export function parseBounds(raw?: string): Bounds | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
}

export function parseUiHierarchy(xml: string): UiNode[] {
  const doc = parser.parse(xml);
  const result: UiNode[] = [];
  visit(doc.hierarchy?.node, result);
  return result;
}

function visit(value: unknown, result: UiNode[]) {
  if (!value) return;
  const nodes = Array.isArray(value) ? value : [value];
  for (const raw of nodes) {
    const node = raw as Record<string, unknown>;
    result.push({
      text: stringAttr(node.text),
      resourceId: stringAttr(node["resource-id"]),
      className: stringAttr(node.class),
      contentDesc: stringAttr(node["content-desc"]),
      bounds: parseBounds(stringAttr(node.bounds)),
      clickable: boolAttr(node.clickable),
      enabled: boolAttr(node.enabled),
      selected: boolAttr(node.selected)
    });
    visit(node.node, result);
  }
}

function stringAttr(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function boolAttr(value: unknown) {
  return value === true || value === "true";
}

export function findNode(nodes: UiNode[], selector: NodeSelector) {
  return nodes.find((node) => {
    if (selector.resourceId && node.resourceId !== selector.resourceId) return false;
    if (selector.text && node.text !== selector.text) return false;
    if (selector.contentDesc && node.contentDesc !== selector.contentDesc) return false;
    return true;
  });
}
