import { HttpError } from './http.js';
import { clip } from './ai.js';
import { userClient } from './supabase.js';

export interface ProjectContext {
  workspaceId: string;
  text: string;
}

export async function loadProjectContext(token: string, projectId: string): Promise<ProjectContext> {
  const client = userClient(token);
  const { data: project } = await client
    .from('projects')
    .select('id, workspace_id, name, description, status, priority, start_date, due_date')
    .eq('id', projectId)
    .maybeSingle();
  if (!project) throw new HttpError(404, 'That project wasn’t found.', 'not_found');

  const [tasks, milestones, activity] = await Promise.all([
    client
      .from('tasks')
      .select('title, description, status, priority, due_at, completed_at, updated_at')
      .eq('project_id', projectId)
      .is('parent_task_id', null)
      .is('archived_at', null)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .limit(150),
    client.from('milestones').select('title, due_at, status').eq('project_id', projectId).order('due_at').limit(30),
    client.from('activity_events').select('action, metadata_json, created_at').eq('project_id', projectId).order('created_at', { ascending: false }).limit(25),
  ]);

  const payload = {
    project: {
      name: project.name,
      description: clip(project.description, 600),
      status: project.status,
      priority: project.priority,
      start_date: project.start_date,
      due_date: project.due_date,
    },
    tasks: (tasks.data ?? []).map((t) => ({
      title: clip(t.title as string, 120),
      description: clip(t.description as string, 200),
      status: t.status,
      priority: t.priority,
      due: t.due_at,
      completed: t.completed_at,
    })),
    milestones: milestones.data ?? [],
    recent_activity: (activity.data ?? []).map((a) => ({ action: a.action, at: a.created_at, title: (a.metadata_json as { title?: string })?.title ?? null })),
    today: new Date().toISOString().slice(0, 10),
  };
  return { workspaceId: project.workspace_id as string, text: JSON.stringify(payload) };
}
