import { match } from "ts-pattern";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import type { Result } from "./result.js";
import { fromZod, fromZodWith } from "./schema.js";

const userSchema = z.object({
	name: z.string(),
});

const accountSchema = z.strictObject({
	name: z.string().min(3),
});

/**
 * テスト用の、種類ごとのデータを持つ失敗 1 件
 */
type AccountIssue =
	| {
			kind: "too_short";
			path: readonly PropertyKey[];
			minimum: number | bigint;
	  }
	| {
			kind: "unknown_keys";
			path: readonly PropertyKey[];
			keys: readonly string[];
	  }
	| { kind: "other"; path: readonly PropertyKey[]; message: string };

/**
 * テスト用の、パースの失敗
 */
type AccountError = {
	kind: "invalid_account";
	issues: readonly AccountIssue[];
};

const toAccountIssue = (issue: z.core.$ZodIssue): AccountIssue => {
	return match(issue)
		.returnType<AccountIssue>()
		.with({ code: "too_small" }, ({ path, minimum }) => ({
			kind: "too_short",
			path,
			minimum,
		}))
		.with({ code: "unrecognized_keys" }, ({ path, keys }) => ({
			kind: "unknown_keys",
			path,
			keys,
		}))
		.otherwise(({ path, message }) => ({ kind: "other", path, message }));
};

const toAccountError = (issues: readonly z.core.$ZodIssue[]): AccountError => {
	return { kind: "invalid_account", issues: issues.map(toAccountIssue) };
};

describe("fromZod", () => {
	it("正常系: パース成功を ok に変換する", () => {
		const result = fromZod(userSchema.safeParse({ name: "Alice" }));

		expect(result).toStrictEqual({ ok: true, value: { name: "Alice" } });
	});

	it("正常系: パース失敗を kind タグ付きの err に変換する", () => {
		const result = fromZod(userSchema.safeParse({ name: 1 }));
		const error = result.ok ? undefined : result.error;

		expect(error?.kind).toBe("schema");
	});

	it("正常系: 失敗には issue の path と message が入る", () => {
		const result = fromZod(userSchema.safeParse({}));
		const error = result.ok ? undefined : result.error;

		expect(error?.issues[0]?.path).toStrictEqual(["name"]);
		expect(error?.issues[0]?.message).toBeTypeOf("string");
	});
});

describe("fromZodWith", () => {
	it("正常系: パース成功を ok に変換する", () => {
		const result = fromZodWith(
			accountSchema.safeParse({ name: "Alice" }),
			toAccountError,
		);

		expect(result).toStrictEqual({ ok: true, value: { name: "Alice" } });
	});

	it("正常系: パース失敗を、変換関数が issue から作成したエラーの err に変換する", () => {
		const result = fromZodWith(
			accountSchema.safeParse({ name: "Al", nickname: "A" }),
			toAccountError,
		);

		expect(result).toStrictEqual({
			ok: false,
			error: {
				kind: "invalid_account",
				issues: [
					{ kind: "too_short", path: ["name"], minimum: 3 },

					{ kind: "unknown_keys", path: [], keys: ["nickname"] },
				],
			},
		});
	});

	it("型契約: 成功の型はスキーマから、失敗の型は変換関数から決まる", () => {
		const result = fromZodWith(
			accountSchema.safeParse({ name: "Alice" }),
			toAccountError,
		);

		expectTypeOf(result).toEqualTypeOf<
			Result<{ name: string }, AccountError>
		>();
	});
});
