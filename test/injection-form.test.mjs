import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID as nodeRandomUUID } from "node:crypto";

/**
 * dsh-proactive-compaction 注入帧规范（docs/form-spec.md）契约测试。
 *
 * 锚点只服务于当步 CoT（防止过度防御性验证），不是长线结论账本；
 * 长线结论由 derive-watcher 负责，旧锚点压掉不影响后续决策，必须声明 form=all。
 * 私有值（如早期的 "notice"）或缺失都只会被引擎兜底成 protected 屏障，
 * 语义不显式且无法在面板区分。本测试锁死：
 *   1) 锚点 source.form 恒为 all；
 *   2) PLUGIN_SOURCE 只承载身份，不混入会话压缩语义；
 *   3) lib/index.js 内所有 form 字面量都在三值白名单内。
 *
 * 加载方式沿用仓库惯例：读 lib/index.js 源码、剥掉 import/export 行后
 * 用 new Function 工厂还原模块作用域；被剥掉的 node:crypto 与 trace 运行时
 * 符号由宿主作用域补齐。
 */
const sourcePath = new URL("../lib/index.js", import.meta.url);
const rawSource = readFileSync(sourcePath, "utf8");
let source = rawSource.replace(/^import .*$/gm, "").replace(/^export .*$/gm, "");
globalThis.randomUUID ??= nodeRandomUUID;
globalThis.setTraceConfig ??= () => "sha256:test-trace-config";
globalThis.trace ??= {
	emit() {},
	bind() {},
	recordChangeConfig() {},
	getBinding() { return null; },
	hashInput() { return "sha256:test-trace-input"; }
};
const factory = new Function(`${source}; return { buildAnchorContext, PLUGIN_SOURCE };`);
const { buildAnchorContext, PLUGIN_SOURCE } = factory();

test("锚点注入帧显式声明 form=all，且保持 producer 身份", () => {
	const anchor = buildAnchorContext("结论 A → B", "cot-anchor: test");
	assert.equal(anchor.source?.form, "all");
	assert.equal(anchor.source?.kind, "plugin:dsh-cot-anchor");
	assert.equal(anchor.source?.plugin, "dsh-cot-anchor");
	assert.equal(anchor.source?.summary, "cot-anchor: test");
	assert.equal(anchor.role, "user");
	assert.ok(Object.isFrozen(anchor) && Object.isFrozen(anchor.source), "锚点深度冻结（与官方 notice 形态一致）");
});

test("PLUGIN_SOURCE 不携带 form（注入语义不混进内部 LLM 请求）", () => {
	assert.equal(PLUGIN_SOURCE.form, undefined);
});

test("lib/index.js 内所有 form 字面量均在 all/latest/protected 白名单内", () => {
	const legal = new Set(["all", "latest", "protected"]);
	const formValues = [...rawSource.matchAll(/\bform:\s*"([^"]+)"/g)].map((match) => match[1]);
	assert.ok(formValues.length > 0, "至少声明一处 form");
	assert.ok(formValues.every((value) => legal.has(value)), `非法 form：${formValues.join(", ")}`);
	assert.ok(formValues.includes("all"), "锚点必须声明 all");
	assert.ok(!formValues.includes("notice"), "不得再出现私有值 notice");
});
