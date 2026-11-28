import { HttpError } from './http.js';
import { userClient } from './supabase.js';

export interface UploadTarget {
  workspaceId: string;
  projectId: string;
  taskId: string | null;
}

export async function resolveUploadTarget(
  token: string,
  input: { workspaceId: string; projectId?: string; taskId?: string },
): Promise<UploadTarget> {
  const client = userClient(token);
  let projectId = input.projectId ?? null;
  let taskId: string | null = null;
  let workspaceId: string | null = null;

  if (input.taskId) {
    const { data } = await client.from('tasks').select('id, project_id, workspace_id').eq('id', input.taskId).maybeSingle();
    if (!data) throw new HttpError(404, 'That task wasn’t found.', 'not_found');
    taskId = data.id as string;
    projectId = data.project_id as string;
    workspaceId = data.workspace_id as string;
  } else if (projectId) {
    const { data } = await client.from('projects').select('id, workspace_id').eq('id', projectId).maybeSingle();
    if (!data) throw new HttpError(404, 'That project wasn’t found.', 'not_found');
    workspaceId = data.workspace_id as string;
  } else {
    throw new HttpError(400, 'Attach files to a task or a project.', 'invalid_input');
  }

  if (workspaceId !== input.workspaceId || !projectId) throw new HttpError(403, 'You can’t add files here.', 'forbidden');
  const { data: writable, error } = await client.rpc('can_write_project', { pid: projectId });
  if (error || writable !== true) throw new HttpError(403, 'You don’t have permission to add files here.', 'forbidden');
  return { workspaceId, projectId, taskId };
}
