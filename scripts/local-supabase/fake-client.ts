// supabase-js'in seed yardımcılarında (scripts/lib/demo.ts) kullanılan alt kümesini PGlite üzerinde taklit eder.
// Sadece yerel sahte Supabase'in başlangıç verisini yazmak için.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PGlite } from "@electric-sql/pglite";

type Filter = { kind: "eq" | "in"; c: string; v: unknown };
type Op = "select" | "insert" | "upsert" | "delete" | "update";

export function fakeClient(db: PGlite) {
  function builder(table: string) {
    const st = {
      op: "select" as Op,
      cols: "*",
      rows: null as any,
      filters: [] as Filter[],
      single: false,
      maybe: false,
      returning: false,
      onConflict: null as string | null,
      patch: null as Record<string, unknown> | null,
      order: null as string | null,
    };
    const where = (params: unknown[]) =>
      st.filters.length
        ? " where " +
          st.filters
            .map((f) => {
              params.push(f.v);
              return f.kind === "eq" ? `${f.c} = $${params.length}` : `${f.c} = any($${params.length})`;
            })
            .join(" and ")
        : "";

    async function run() {
      try {
        const params: unknown[] = [];
        let sql: string;
        if (st.op === "select") {
          sql = `select ${st.cols} from ${table}` + where(params) + (st.order ? ` order by ${st.order}` : "");
        } else if (st.op === "delete") {
          sql = `delete from ${table}` + where(params);
        } else if (st.op === "update") {
          const patch = st.patch!;
          const sets = Object.keys(patch).map((k) => {
            params.push(patch[k]);
            return `${k} = $${params.length}`;
          });
          sql = `update ${table} set ${sets.join(", ")}` + where(params);
          if (st.returning) sql += ` returning ${st.cols}`;
        } else {
          const rows: Record<string, unknown>[] = Array.isArray(st.rows) ? st.rows : [st.rows];
          const keys = [...new Set(rows.flatMap(Object.keys))];
          const values = rows.map((r) => {
            const slots = keys.map((k) => {
              params.push(r[k] === undefined ? null : r[k]);
              return `$${params.length}`;
            });
            return `(${slots.join(",")})`;
          });
          sql = `insert into ${table} (${keys.join(",")}) values ${values.join(",")}`;
          if (st.op === "upsert") {
            sql += ` on conflict (${st.onConflict}) do update set ` + keys.map((k) => `${k}=excluded.${k}`).join(",");
          }
          if (st.returning) sql += ` returning ${st.cols}`;
        }
        const res = await db.query<any>(sql, params);
        let data: any = st.op === "select" || st.returning ? res.rows : null;
        if (st.single) {
          if (data.length !== 1) throw new Error(`single: ${data.length} satır`);
          data = data[0];
        }
        if (st.maybe) data = data[0] ?? null;
        return { data, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    }

    const set = (op: Op) => (st.op = op);
    const b: any = {
      select(cols = "*") {
        if (st.op === "select") st.cols = cols;
        else {
          st.returning = true;
          st.cols = cols;
        }
        return b;
      },
      insert(rows: unknown) {
        set("insert");
        st.rows = rows;
        return b;
      },
      upsert(rows: unknown, o: { onConflict: string }) {
        set("upsert");
        st.rows = rows;
        st.onConflict = o.onConflict;
        return b;
      },
      delete() {
        set("delete");
        return b;
      },
      update(p: Record<string, unknown>) {
        set("update");
        st.patch = p;
        return b;
      },
      eq(c: string, v: unknown) {
        st.filters.push({ kind: "eq", c, v });
        return b;
      },
      in(c: string, v: unknown) {
        st.filters.push({ kind: "in", c, v });
        return b;
      },
      order(c: string) {
        st.order = c;
        return b;
      },
      single() {
        st.single = true;
        return b;
      },
      maybeSingle() {
        st.maybe = true;
        return b;
      },
      then(res: (v: unknown) => unknown, rej: (e: unknown) => unknown) {
        return run().then(res, rej);
      },
    };
    return b;
  }
  return { from: builder };
}
