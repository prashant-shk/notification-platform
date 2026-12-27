import { templatePool } from "../db/pool.js";
import type { CreateTemplateInterface, Template_Record } from "../types/template.js";

export async function createTemplate(input: CreateTemplateInterface): Promise<Template_Record> {
  const { rows } = await templatePool.query<Template_Record>(
    `INSERT INTO template_schema
       (client_id, name, type, channel, content, variables, version)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING template_id, client_id, name, type, channel, content, variables,
               version, is_active, created_at, updated_at`,
    [
      input.client_id,
      input.name,
      input.type,
      input.channel,
      input.content,
      input.variables,
      input.version,
    ]
  );
  const template = rows[0];
  if (!template) {
    throw new Error("Failed to create template");
  }
  return template;
}

export async function getTemplates(clientId: string): Promise<Template_Record[]> {
  const { rows } = await templatePool.query<Template_Record>(
    `SELECT template_id, client_id, name, type, channel, content, variables,
            version, is_active, created_at, updated_at
       FROM template_schema
      WHERE client_id = $1
      ORDER BY created_at DESC`,
    [clientId]
  );
  return rows;
}
