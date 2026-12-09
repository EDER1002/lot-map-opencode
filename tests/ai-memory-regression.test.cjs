const { test } = require("node:test");
const assert = require("node:assert/strict");
const { toolStation } = require("../.test-build/activity.js");

const providers = [
  ["ai-memory", "memory_status", "memory"],
  ["graphify", "graph_stats", "graphify"],
  ["obsidian", "vault_stats", "obsidian"],
  ["obsidian-general", "vault_stats", "obsidian"]
];

for (const [namespace, method, provider] of providers) {
  test(`Code Mode recognizes ${namespace}`, () => {
    const code = `return await tools["${namespace}"].${method}({})`;
    const result = toolStation("execute", { code });

    assert.equal(result.station, "memory");
    assert.equal(result.provider, provider);
  });
}

test("Does not classify quoted examples as memory activity", () => {
  const example = `tools["ai-memory"].memory_status({})`;
  const code = "const example = " + JSON.stringify(example);

  assert.notEqual(
    toolStation("execute", { code }).station,
    "memory"
  );
});

test("Mixed memory providers retain conservative classification", () => {
  const code = `
    await tools["ai-memory"].memory_status({});
    await tools["graphify"].graph_stats({});
  `;

  assert.notEqual(
    toolStation("execute", { code }).station,
    "memory"
  );
});
