/**
 * Shared types for the LMS admin module.
 * Field names mirror the base database in `LMS Data/schema.sql` so the UI and
 * the data model cannot drift apart.
 */

export type CourseStatus =
  | 'draft'
  | 'in_review'
  | 'published'
  | 'retired'
  | 'archived';

export type CourseDeliveryType = 'elearning' | 'ilt' | 'blended';

/** Learner proficiency the course targets. Reuses the platform "Scale"
 *  component; selectable values are configured at Global tier. */
export type CourseDifficulty = 'beginner' | 'intermediate' | 'advanced';

/** Business reason the course exists. */
export type LearningObjective =
  | 'compliance' | 'onboarding' | 'role_requirement'
  | 'skill_development' | 'certification';

/** Display labels. Kept beside the types so wording never drifts per screen. */
export const COURSE_TYPE_LABEL: Record<CourseDeliveryType, string> = {
  elearning: 'Self-paced (eLearning)',
  ilt:       'Instructor-Led (ILT)',
  blended:   'Blended',
};

export const DIFFICULTY_LABEL: Record<CourseDifficulty, string> = {
  beginner:     'Beginner',
  intermediate: 'Intermediate',
  advanced:     'Advanced',
};

export const OBJECTIVE_LABEL: Record<LearningObjective, string> = {
  compliance:        'Compliance',
  onboarding:        'Onboarding',
  role_requirement:  'Role Requirement',
  skill_development: 'Skill Development',
  certification:     'Certification',
};

/**
 * A course folder. Folders are an organisational layer over `course` and may
 * nest up to `MAX_FOLDER_DEPTH` levels.
 */
export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  /** 0 = root. Never exceeds MAX_FOLDER_DEPTH - 1. */
  depth: number;
  /** Courses filed directly in this folder — excludes descendants. */
  courseCount: number;
}

/** Folders nest three levels deep: root → child → grandchild. */
export const MAX_FOLDER_DEPTH = 3;

/** A folder flattened for rendering, carrying its subtree roll-up. */
export interface FolderTreeNode extends Folder {
  children: FolderTreeNode[];
  /** courseCount for this folder plus every descendant. */
  rollupCount: number;
}

/** Builds the render tree and rolls counts up from the leaves. */
export function buildFolderTree(folders: Folder[]): FolderTreeNode[] {
  const byId = new Map<string, FolderTreeNode>();
  folders.forEach(f => byId.set(f.id, { ...f, children: [], rollupCount: f.courseCount }));

  const roots: FolderTreeNode[] = [];
  byId.forEach(node => {
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (parent) { parent.children.push(node); } else { roots.push(node); }
  });

  // Deepest-first so a parent's roll-up already includes its children's.
  [...byId.values()]
    .sort((a, b) => b.depth - a.depth)
    .forEach(node => {
      const parent = node.parentId ? byId.get(node.parentId) : undefined;
      if (parent) { parent.rollupCount += node.rollupCount; }
    });

  return roots;
}

/** Depth-first flatten, for rendering a tree as an indented flat list. */
export function flattenFolderTree(nodes: FolderTreeNode[]): FolderTreeNode[] {
  return nodes.flatMap(n => [n, ...flattenFolderTree(n.children)]);
}

export interface Contributor {
  id: string;
  name: string;
  imageUrl: string | null;
}

/** One row in the course listing table (CRS-01). */
export interface CourseRow {
  id: string;
  code: string;
  title: string;
  folderId: string | null;
  contributors: Contributor[];
  status: CourseStatus;
  /** All languages the course is available in. The first is the primary; the
   *  rest render as a "+N" badge whose tooltip lists them. */
  languages: string[];
  lastModified: string;   // ISO-8601
  deliveryType: CourseDeliveryType;
  difficulty: CourseDifficulty | null;
  learningObjective: LearningObjective | null;
  enrolledCount: number;
  selected?: boolean;
}

/** Column definition driving both the header and the horizontal scroll region. */
export interface CourseColumn {
  key: string;
  label: string;
  /** Columns opt out of sorting; the select and action rails are not data. */
  sortable?: boolean;
  /** Fixed pixel width — the table is width-driven so the sticky action
   *  column and the scrolling region stay in sync. */
  width: number;
  align?: 'left' | 'right' | 'center';
}

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  /** null = unsorted. */
  key: string | null;
  direction: SortDirection;
}

export interface FolderChange {
  courseId: string;
  folderId: string | null;
}

export type CourseRowAction =
  | 'assign_users'      // opens the User Assignment side panel  (built later)
  | 'course_settings'   // opens the Course Settings side panel  (built later)
  | 'duplicate'
  | 'new_version'
  | 'move_to_folder'
  | 'preview'
  | 'retire'
  | 'delete';

export interface RowActionEvent {
  courseId: string;
  action: CourseRowAction;
}

/** Status badge presentation. Kept in one place so tone never drifts per screen. */
export const COURSE_STATUS_META: Record<
  CourseStatus,
  { label: string; tone: 'success' | 'warning' | 'info' | 'neutral' | 'error' }
> = {
  draft:      { label: 'Draft',      tone: 'neutral' },
  in_review:  { label: 'In Review',  tone: 'success' },
  published:  { label: 'Published',  tone: 'info' },
  retired:    { label: 'Retired',    tone: 'warning' },
  archived:   { label: 'Archived',   tone: 'neutral' },
};

// =============================================================================
// Learning Objects (OBJ-01)
// Field set follows the Learning Objects settings spec. Anything marked
// "Backlog, will be solved with LO Repository" there — availability, OU/group,
// prerequisites, category, custom fields, email notifications — is deliberately
// absent rather than stubbed.
// =============================================================================

export type LearningObjectType =
  | 'video' | 'document' | 'scorm' | 'xapi' | 'rich_page' | 'link' | 'audio' | 'image';

/** The three types the Add menu offers today; the rest exist from migration. */
export type CreatableObjectType = 'video' | 'document' | 'scorm';

/** Repository context is Publish/Unpublish. Course context uses Show/Hide,
 *  which belongs to the course item, not the object. */
export type LearningObjectStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type FileFormat = 'pdf' | 'ppt' | 'doc' | 'xlsx' | 'gsuite';

/** Uploaded file vs externally hosted. Captured at creation, not a setting. */
export type SourceKind = 'file' | 'url';

/** SCORM/xAPI only. Defaults to a new tab; changeable per object. */
export type ShowAs = 'popup' | 'embedded';

export const OBJECT_TYPE_LABEL: Record<LearningObjectType, string> = {
  video:     'Video',
  document:  'File & PDF',
  scorm:     'SCORM',
  xapi:      'xAPI',
  rich_page: 'Rich Page',
  link:      'Link',
  audio:     'Audio',
  image:     'Image',
};

export const FILE_FORMAT_LABEL: Record<FileFormat, string> = {
  pdf: 'PDF', ppt: 'PPT', doc: 'DOC', xlsx: 'XLSX', gsuite: 'Google Suite',
};

export const OBJECT_STATUS_META: Record<
  LearningObjectStatus,
  { label: string; tone: 'success' | 'warning' | 'info' | 'neutral' | 'error' }
> = {
  draft:       { label: 'Draft',       tone: 'neutral' },
  published:   { label: 'Published',   tone: 'success' },
  unpublished: { label: 'Unpublished', tone: 'warning' },
  archived:    { label: 'Archived',    tone: 'neutral' },
};

/** One row in the learning object repository (OBJ-01). */
export interface LearningObjectRow {
  id: string;
  title: string;
  objectType: LearningObjectType;
  status: LearningObjectStatus;
  sourceKind: SourceKind;
  /** Content vendor or source organisation — YouTube, Coursera, internal team. */
  provider: string | null;
  /** Concrete format for File & PDF objects; null for video and packages. */
  fileFormat: FileFormat | null;
  /** Minutes. Shown as a human duration. */
  durationMinutes: number | null;
  /** Formal CPD/CEU credits awarded on completion. */
  credits: number | null;
  languages: string[];
  versionNo: number;
  /** Read-only telemetry from the repository — never editable. */
  viewCount: number;
  /** How many courses and paths reference this object. Drives the impact
   *  warning before any destructive or propagating change. */
  usedInCount: number;
  skills: { id: string; name: string }[];
  owner: Contributor;
  lastModified: string;
  thumbnailUrl: string | null;
  showAs: ShowAs | null;
  selected?: boolean;
}

export type ObjectRowAction =
  | 'edit'            // opens the object editor      (built later)
  | 'settings'        // opens the settings panel     (built later)
  | 'preview'
  | 'duplicate'
  | 'new_version'
  | 'version_history'   // opens GLB-06 Version History panel
  | 'add_to_course'
  | 'publish'
  | 'unpublish'
  | 'delete';

export interface ObjectRowActionEvent {
  objectId: string;
  action: ObjectRowAction;
}
