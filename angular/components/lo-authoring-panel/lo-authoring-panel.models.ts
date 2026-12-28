/**
 * DOM-78 · Learning-object authoring panel — contract
 *
 * These types are the reuse contract. `CRS-02` (course creation) imports this
 * file and nothing else; if a change here does not break the course-creation
 * call site, the panel is still genuinely shared.
 */

export type LoObjectType = 'video' | 'document' | 'scorm' | 'xapi';

/**
 * Which surface the panel is opened from. This is the ONLY difference between
 * authoring from the repository and authoring inside a course.
 *
 * The settings sheet is explicit that Show/Hide is a course-context control and
 * Publish/Unpublish is the repository one — they are not one field with two
 * labels, so they are not modelled as one.
 */
export type LoAuthoringContext = 'repository' | 'course';

export type LoAuthoringTab = 'content' | 'details' | 'settings';

/** empty → uploading → ready. Swapping a source is Remove then upload, so there
    is no `replacing` phase to keep in sync. */
export type LoContentPhase = 'empty' | 'uploading' | 'ready';

export type LoDetailPhase = 'empty' | 'fetching' | 'ready';

export interface LoSource {
  kind: 'file' | 'url';
  name: string;
  /** Object URL for an uploaded file, or a direct media URL. */
  playableUrl: string | null;
  /** Platform embed URL where the platform publishes one (YouTube, Vimeo). */
  embedUrl: string | null;
  /** Original pasted URL, for the link-out when we cannot embed. */
  url: string | null;
  provider: string | null;
  sizeBytes: number | null;
  fileExt: string | null;
}

/** Facts read off the media. Null where the source cannot be read. */
export interface LoMediaMeta {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  posterUrl: string | null;
  /** True when reconstructed from a stored duration rather than measured off the
      media — the value is then only accurate to the minute. */
  derived?: boolean;
}

export type ThumbnailSource = 'auto' | 'upload' | 'url' | 'library';

/**
 * Video settings, from the settings sheet's Video column. Only rows the sheet
 * puts in scope for v1 are here — Availability/OU, Include subordinates,
 * Pre-approved, Register on approval, Category, Prerequisites, Keywords, Number
 * of views, End object marker, Publish window, Version end date, Email
 * notifications, Custom fields and OJT are backlog or out-of-MVP and are absent
 * rather than present-and-disabled.
 *
 * Launch mode (inline) and player dimensions (automatic) are fixed by the sheet,
 * so they are not fields — the panel renders them as read-only rows.
 */
export interface VideoSettings {
  autoplay: boolean;
  durationMinutes: number | null;
  credits: number | null;
  thumbnailSource: ThumbnailSource;
  thumbnailUrl: string | null;
  languages: string[];
  defaultLanguage: string;
  /** Course context only. */
  showInCourse: boolean;
}

export const videoSettingDefaults = (): VideoSettings => ({
  autoplay: true,             // sheet: "By default autoplay on page load"
  durationMinutes: null,      // sheet: prefilled from the media
  credits: null,              // sheet: Yes (MVP) — CPD/CEU
  thumbnailSource: 'auto',
  thumbnailUrl: null,
  languages: ['English'],
  defaultLanguage: 'English',
  showInCourse: true,
});

/** A skill from the HCM taxonomy. There is no free-text skill path — L2. */
export interface SkillRef {
  id: string;
  code?: string;
  name: string;
  category: string;
}

/** What the panel emits on save. */
export interface LoDraft {
  title: string;
  objectType: LoObjectType;
  status: 'draft' | 'published';
  source: LoSource;
  meta: LoMediaMeta | null;
  descriptionHtml: string;
  skills: SkillRef[];
  /** Free-text, for catalogue search and curation only. Unlike skills, tags never
      touch the taxonomy and never write proficiency. Owner call 2026-08-18 —
      the settings sheet had marked Keywords/Tags out of MVP for video. */
  tags: string[];
  settings: VideoSettings;
}

/** Which setting a Details row hands off to, for the jump-to-setting affordance. */
export type SettingKey =
  | 'duration' | 'credits' | 'thumbnail' | 'languages' | 'autoplay' | 'showInCourse';
