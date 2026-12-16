import type { Result } from "./result.js";
import { err, ok } from "./result.js";

/**
 * スキーマ検証の失敗 1 件
 */
export type SchemaIssue = {
	path: readonly PropertyKey[];
	message: string;
};

/**
 * スキーマ検証の失敗(kind タグ付き)
 */
export type SchemaError = {
	kind: "schema";
	issues: readonly SchemaIssue[];
};

/**
 * Zod の safeParse 互換の戻り値(構造的型なので zod 本体への依存は無い)
 */
export type SafeParseLike<T> =
	| { success: true; data: T }
	| { success: false; error: { issues: readonly SchemaIssue[] } };

/**
 * issue の型を呼び出し側の引数から推論する、safeParse 互換の戻り値
 */
export type SafeParseLikeWith<T, I> =
	| { success: true; data: T }
	| { success: false; error: { issues: readonly I[] } };

/**
 * issue の一覧をドメインのエラーに変換する関数
 */
export type ToSchemaError<I, E> = (issues: readonly I[]) => E;

/**
 * safeParse の戻り値を、変換関数が返すエラーの Result に変換する
 *
 * issue の種類ごとのデータ (minimum、keys など) をエラーに持たせるときに使う。
 */
export const fromZodWith = <T, I, E>(
	parsed: SafeParseLikeWith<T, I>,
	toError: ToSchemaError<I, E>,
): Result<T, E> => {
	if (parsed.success) {
		return ok(parsed.data);
	}

	return err(toError(parsed.error.issues));
};

const toSchemaError = (issues: readonly SchemaIssue[]): SchemaError => {
	return {
		kind: "schema",
		issues: issues.map((issue) => ({
			path: issue.path,
			message: issue.message,
		})),
	};
};

/**
 * safeParse の戻り値を Result に変換する(Parse, Don't Validate の境界で使う)
 */
export const fromZod = <T>(
	parsed: SafeParseLike<T>,
): Result<T, SchemaError> => {
	return fromZodWith(parsed, toSchemaError);
};
