export type ApplicationStage =
  | 'SAVED'
  | 'APPLIED'
  | 'ONLINE_ASSESSMENT'
  | 'HR_SCREENING'
  | 'TECHNICAL_INTERVIEW'
  | 'HIRING_MANAGER'
  | 'OFFER'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'ACCEPTED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type DocumentType = 'RESUME' | 'COVER_LETTER' | 'PORTFOLIO' | 'CERTIFICATE' | 'OTHER';
export type NoteType = 'GENERAL' | 'INTERVIEW_FEEDBACK' | 'RECRUITER_CONVERSATION';

export interface User {
  id: string;
  email: string;
  fullName: string;
  headline?: string | null;
  targetRole?: string | null;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  website?: string | null;
  location?: string | null;
  industry?: string | null;
  notes?: string | null;
  _count?: { applications: number; contacts: number };
  applications?: Application[];
  contacts?: Contact[];
}

export interface Contact {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  companyId?: string | null;
  company?: { id: string; name: string } | null;
  linkedinUrl?: string | null;
  notes?: string | null;
}

export interface Application {
  id: string;
  companyId?: string | null;
  companyName: string;
  roleTitle: string;
  location?: string | null;
  jobUrl?: string | null;
  source?: string | null;
  salaryInfo?: string | null;
  jobDescription?: string | null;
  applicationDate: string;
  firstResponseDate?: string | null;
  stage: ApplicationStage;
  statusNotes?: string | null;
  extractedSkills: string[];
  matchScore?: number | null;
  createdAt: string;
  updatedAt: string;
  _count?: { tasks: number; notes: number; documents: number };
}

export interface Task {
  id: string;
  applicationId?: string | null;
  application?: { id: string; companyName: string; roleTitle: string; stage?: string } | null;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  applicationId?: string | null;
  application?: { id: string; companyName: string; roleTitle: string } | null;
  title: string;
  type: DocumentType;
  fileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  applicationId: string;
  type: NoteType;
  title?: string | null;
  content: string;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  applicationId?: string | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  applicationId?: string | null;
  taskId?: string | null;
  title: string;
  message?: string | null;
  remindAt: string;
  status: 'SCHEDULED' | 'SENT' | 'CANCELLED' | 'FAILED';
  application?: { id: string; companyName: string; roleTitle: string } | null;
}
