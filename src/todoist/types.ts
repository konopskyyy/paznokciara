export interface Due {
  date: string;
  string: string;
  lang?: string;
  is_recurring: boolean;
  datetime?: string | null;
  timezone?: string | null;
}

export interface Deadline {
  date: string;
  lang?: string;
}

export interface Task {
  id: string;
  content: string;
  description: string;
  project_id: string;
  section_id: string | null;
  parent_id: string | null;
  labels: string[];
  priority: number;
  due: Due | null;
  deadline: Deadline | null;
  duration: { amount: number; unit: string } | null;
  added_at?: string;
  updated_at?: string | null;
  completed_at?: string | null;
  is_completed?: boolean;
  [key: string]: unknown;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  color?: string;
  parent_id?: string | null;
  is_favorite?: boolean;
  is_archived?: boolean;
  view_style?: string;
  [key: string]: unknown;
}

export interface Section {
  id: string;
  name: string;
  project_id: string;
  description?: string | null;
  section_order?: number;
  is_archived?: boolean;
  [key: string]: unknown;
}

export interface Label {
  id: string;
  name: string;
  color?: string;
  order?: number | null;
  is_favorite?: boolean;
  [key: string]: unknown;
}

export interface Comment {
  id: string;
  content: string;
  posted_uid?: string | null;
  posted_at?: string | null;
  task_id?: string;
  project_id?: string;
  [key: string]: unknown;
}

export interface User {
  id: string;
  email?: string;
  full_name?: string;
  is_premium?: boolean;
  [key: string]: unknown;
}

export interface CompletedTask {
  id: string;
  content?: string;
  project_id?: string;
  completed_at?: string;
  [key: string]: unknown;
}

export interface ProductivityStats {
  [key: string]: unknown;
}
