import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef,
  EventEmitter, Input, Output, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MediaUploaderComponent, UploaderRejection } from '../media-uploader/media-uploader.component';
import { RichTextEditorComponent } from '../rich-text-editor/rich-text-editor.component';
import {
  LoAuthoringContext, LoAuthoringTab, LoContentPhase, LoDetailPhase, LoDraft,
  LoMediaMeta, LoObjectType, LoSource, SettingKey, SkillRef, VideoSettings,
  videoSettingDefaults,
} from './lo-authoring-panel.models';

/**
 * DOM-78 · Learning-object authoring panel
 * [SDS: Panel - Right 6673-138474] · [SDS: Tabs 6673-69410]
 *
 * A SHARED surface. The same panel authors a learning object from the repository
 * (OBJ-02) and from inside course creation (CRS-02) — `context` is the only
 * difference. See lo-authoring-panel.models.ts for the contract.
 *
 * Three tabs, and the tab order encodes a dependency rather than a sequence: a
 * video's details cannot exist before its source is attached, so Details and
 * Settings hold an empty state until one does. That is why this is a panel with
 * tabs and not the wizard the sitemap originally specified (master reference §13).
 */
@Component({
  selector: 'lms-lo-authoring-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MediaUploaderComponent, RichTextEditorComponent],
  templateUrl: './lo-authoring-panel.component.html',
  styleUrls: ['./lo-authoring-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoAuthoringPanelComponent {
  @Input() open = false;
  @Input() type: LoObjectType = 'video';
  @Input() context: LoAuthoringContext = 'repository';
  /** The HCM taxonomy for the GLB-02 typeahead. */
  @Input() taxonomy: SkillRef[] = [];

  @Output() saved = new EventEmitter<LoDraft>();
  @Output() dismissed = new EventEmitter<void>();

  @ViewChild('panel') panelRef?: ElementRef<HTMLElement>;
  @ViewChild('body') bodyRef?: ElementRef<HTMLElement>;

  tab: LoAuthoringTab = 'content';
  phase: LoContentPhase = 'empty';
  detailPhase: LoDetailPhase = 'empty';

  source: LoSource | null = null;
  /** The video being uploaded while one is still attached — named in the
      progress row, because `source` still holds the outgoing one. */
  incoming: LoSource | null = null;
  meta: LoMediaMeta | null = null;

  title = '';
  descriptionHtml = '';
  skills: SkillRef[] = [];
  tags: string[] = [];
  tagTerm = '';
  settings: VideoSettings = videoSettingDefaults();

  uploadPct = 0;
  dirty = false;
  errorMessage = '';
  skillTerm = '';
  skillListOpen = false;
  flashedSetting: SettingKey | null = null;

  readonly accept = 'video/mp4,video/webm,video/quicktime,video/x-msvideo,.mp4,.webm,.mov,.avi';
  readonly maxBytes = 2 * 1024 * 1024 * 1024;
  readonly uploaderHint = 'MP4, WEBM, MOV, AVI (2 GB)';

  /* Header suffix per type. Matches the labels the repository table uses, so the
     panel and the list never disagree about what a type is called. */
  private static readonly TYPE_TITLE: Record<LoObjectType, string> = {
    video: 'Video', document: 'File & PDF', scorm: 'SCORM', xapi: 'xAPI',
  };

  get typeTitle(): string { return LoAuthoringPanelComponent.TYPE_TITLE[this.type]; }

  constructor(private cdr: ChangeDetectorRef) {}

  /* ---- Gates ------------------------------------------------------------ */

  /** L2 + OBJ-03.2: publish is blocked until at least one skill is attached. */
  get canPublish(): boolean {
    return this.phase === 'ready' && this.skills.length > 0 && !!this.title.trim();
  }

  /** L10: everything is born a draft, so Save stays available. */
  get canSave(): boolean {
    return this.phase === 'ready';
  }

  get publishBlockedReason(): string {
    if (this.phase !== 'ready') { return 'Attach a video first'; }
    if (!this.title.trim())     { return 'Give the video a title'; }
    if (!this.skills.length)    { return 'Attach at least one skill before publishing'; }
    return '';
  }

  get skillMatches(): SkillRef[] {
    const taken = new Set(this.skills.map(s => s.id));
    const t = this.skillTerm.trim().toLowerCase();
    return this.taxonomy
      .filter(s => !taken.has(s.id))
      .filter(s => !t || s.name.toLowerCase().includes(t) || s.category.toLowerCase().includes(t))
      .slice(0, 8);
  }

  /* ---- Source ----------------------------------------------------------- */

  onFileChosen(file: File): void {
    const ext = (file.name.split('.').pop() || '').toUpperCase();
    this.beginUpload({
      kind: 'file',
      name: file.name,
      playableUrl: URL.createObjectURL(file),
      embedUrl: null,
      url: null,
      provider: 'Internal L&D',
      sizeBytes: file.size,
      fileExt: ext,
    }, file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
  }

  onUrlChosen(url: string): void {
    const p = detectPlatform(url);
    this.beginUpload({
      kind: 'url',
      name: p.embedUrl ? `${p.provider} video` : p.provider,
      playableUrl: p.direct ? url : null,
      embedUrl: p.embedUrl,
      url,
      provider: p.provider,
      sizeBytes: null,
      fileExt: null,
    }, '');
  }

  onRejected(r: UploaderRejection): void {
    this.errorMessage = r.message;
    this.cdr.markForCheck();
  }

  private beginUpload(source: LoSource, suggestedTitle: string): void {
    this.incoming = source;
    this.phase = 'uploading';
    this.detailPhase = 'fetching';
    this.uploadPct = 0;
    this.errorMessage = '';
    this.cdr.markForCheck();

    // In the real build this is the upload's own progress. The metadata read
    // below is what actually gates `ready`.
    const tick = setInterval(() => {
      this.uploadPct = Math.min(100, this.uploadPct + 9);
      this.cdr.markForCheck();
      if (this.uploadPct >= 100) {
        clearInterval(tick);
        this.finishUpload(source, suggestedTitle);
      }
    }, 90);
  }

  private finishUpload(source: LoSource, suggestedTitle: string): void {
    // Release the outgoing object URL only once the new source has replaced it.
    if (this.source?.kind === 'file' && this.source.playableUrl && this.source !== source) {
      URL.revokeObjectURL(this.source.playableUrl);
    }
    this.source = source;
    this.incoming = null;
    this.phase = 'ready';
    if (!this.title) { this.title = suggestedTitle; }
    this.dirty = true;
    this.cdr.markForCheck();
    this.readMetadata(source);
  }

  /**
   * Reads real duration and resolution off the media element. A cross-origin
   * platform page cannot be read, and in that case duration stays null and the
   * Settings tab asks for it — it is never guessed, because it feeds CPD and
   * transcript reporting.
   */
  private readMetadata(source: LoSource): void {
    const settle = (meta: LoMediaMeta) => {
      this.meta = meta;
      this.detailPhase = 'ready';
      if (this.settings.durationMinutes == null && meta.durationSeconds != null) {
        this.settings.durationMinutes = Math.max(1, Math.round(meta.durationSeconds / 60));
      }
      this.cdr.markForCheck();
    };

    if (!source.playableUrl) {
      settle({ durationSeconds: null, width: null, height: null, posterUrl: null });
      return;
    }

    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    let done = false;
    const fail = () => { if (!done) { done = true; settle({ durationSeconds: null, width: null, height: null, posterUrl: null }); } };
    v.addEventListener('loadedmetadata', () => {
      if (done) { return; }
      done = true;
      settle({
        durationSeconds: isFinite(v.duration) ? v.duration : null,
        width: v.videoWidth || null,
        height: v.videoHeight || null,
        posterUrl: null,
      });
    });
    v.addEventListener('error', fail);
    setTimeout(fail, 6000);
    v.src = source.playableUrl;
  }

  /* ---- Replace / remove ------------------------------------------------- */


  removeSource(): void {
    if (this.source?.kind === 'file' && this.source.playableUrl) {
      URL.revokeObjectURL(this.source.playableUrl);
    }
    this.source = null;
    this.meta = null;
    this.phase = 'empty';
    this.detailPhase = 'empty';
    this.settings.durationMinutes = null;
    this.tab = 'content';
    this.dirty = true;
  }

  /* ---- Skills ----------------------------------------------------------- */

  addSkill(s: SkillRef): void {
    this.skills = [...this.skills, s];
    this.skillTerm = '';
    this.skillListOpen = false;
    this.dirty = true;
  }

  removeSkill(id: string): void {
    this.skills = this.skills.filter(s => s.id !== id);
    this.dirty = true;
  }

  /* ---- Tags — free text, deliberately unlike skills --------------------- */

  addTag(): void {
    const value = this.tagTerm.trim().replace(/,+$/, '');
    this.tagTerm = '';
    if (!value) { return; }
    if (this.tags.some(t => t.toLowerCase() === value.toLowerCase())) { return; }
    this.tags = [...this.tags, value];
    this.dirty = true;
  }

  removeTag(index: number): void {
    this.tags = this.tags.filter((_, i) => i !== index);
    this.dirty = true;
  }

  /* ---- Details → Settings ---------------------------------------------- */

  /**
   * Details shows values that Settings owns. The edit icon navigates rather than
   * editing in place, so each setting keeps exactly one home.
   */
  jumpToSetting(key: SettingKey): void {
    this.tab = 'settings';
    this.flashedSetting = null;
    this.cdr.detectChanges();          // the target must exist before we scroll
    requestAnimationFrame(() => {
      const target = this.bodyRef?.nativeElement.querySelector<HTMLElement>(`[data-setting="${key}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.flashedSetting = key;
      this.cdr.markForCheck();
      setTimeout(() => { this.flashedSetting = null; this.cdr.markForCheck(); }, 1600);
    });
  }

  setTab(tab: LoAuthoringTab): void { this.tab = tab; }

  toggle(key: 'autoplay' | 'showInCourse'): void {
    this.settings[key] = !this.settings[key];
    this.dirty = true;
  }

  /* ---- Save ------------------------------------------------------------- */

  save(status: 'draft' | 'published'): void {
    if (status === 'published' && !this.canPublish) { return; }
    if (!this.canSave || !this.source) { return; }
    this.saved.emit({
      title: this.title.trim() || 'Untitled video',
      objectType: this.type,
      status,
      source: this.source,
      meta: this.meta,
      descriptionHtml: this.descriptionHtml,
      skills: [...this.skills],
      tags: [...this.tags],
      settings: { ...this.settings, languages: [...this.settings.languages] },
    });
    this.dirty = false;
    this.hasSaved = true;
  }

  /* ---- GLB-11 · discard confirmation ------------------------------------ */

  discardDialogOpen = false;
  /** Set once a draft has been written, so the dialog can say what is at risk. */
  hasSaved = false;

  /**
   * Names what is about to be lost. "You have unsaved changes" is not
   * information — an admin cannot tell from it whether the thing they spent five
   * minutes on is in that set.
   */
  get unsavedSummary(): string[] {
    const items: string[] = [];
    if (this.source) {
      items.push(this.source.kind === 'file'
        ? `The uploaded video ${this.source.name}`
        : `The ${this.source.provider} video you attached`);
    }
    if (this.title.trim()) { items.push(`The title ${this.title.trim()}`); }
    const desc = this.descriptionHtml.replace(/<[^>]*>/g, '').trim();
    if (desc) { items.push(`The description (${desc.length} character${desc.length === 1 ? '' : 's'})`); }
    if (this.skills.length) {
      items.push(`${this.skills.length} skill${this.skills.length === 1 ? '' : 's'}: ` +
                 this.skills.map(x => x.name).join(', '));
    }
    const touched: string[] = [];
    if (this.settings.credits != null) { touched.push('credits'); }
    if (this.settings.durationMinutes != null) { touched.push('duration'); }
    if (this.settings.languages.length > 1) { touched.push('languages'); }
    if (touched.length) { items.push(`Settings you changed: ${touched.join(', ')}`); }
    return items;
  }

  /** Dismissing with unsaved work warns first; a clean panel just closes. */
  requestDismiss(): void {
    if (this.dirty) { this.discardDialogOpen = true; return; }
    this.dismissed.emit();
  }

  keepEditing(): void { this.discardDialogOpen = false; }

  confirmDiscard(): void {
    this.discardDialogOpen = false;
    this.dismissed.emit();
  }

  saveFromDialog(): void {
    this.discardDialogOpen = false;
    this.save('draft');
  }

  /* ---- Display helpers -------------------------------------------------- */

  fmtClock(seconds: number | null): string {
    if (seconds == null || !isFinite(seconds)) { return '—'; }
    const s = Math.round(seconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
  }

  /** A duration derived from stored whole minutes must not render as m:ss — that
      would claim a precision the record does not carry. */
  get durationLabel(): string {
    const secs = this.meta?.durationSeconds;
    if (secs == null) { return '—'; }
    return this.meta?.derived ? `${Math.round(secs / 60)} min` : this.fmtClock(secs);
  }

  fmtBytes(b: number | null): string {
    if (b == null) { return '—'; }
    if (b < 1024) { return `${b} B`; }
    const units = ['KB', 'MB', 'GB'];
    let v = b / 1024;
    let i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
  }

  readonly thumbnailOptions: Array<{ value: VideoSettings['thumbnailSource']; label: string }> = [
    { value: 'auto',    label: 'Auto — first frame of the video' },
    { value: 'upload',  label: 'Upload an image' },
    { value: 'url',     label: 'External image URL' },
    { value: 'library', label: 'Reuse from Media Library' },
  ];

  trackBySkill = (_: number, s: SkillRef) => s.id;
}

/* Platform detection. `embedUrl` is only set where the platform publishes a real
   embed endpoint — we either play the actual video or say we cannot. */
function detectPlatform(raw: string): { provider: string; embedUrl: string | null; direct: boolean } {
  let u: URL;
  try { u = new URL(raw); } catch { return { provider: raw, embedUrl: null, direct: false }; }
  const host = u.hostname.replace(/^www\./, '');

  if (/(^|\.)youtube\.com$/.test(u.hostname)) {
    const id = u.searchParams.get('v');
    return { provider: 'YouTube', embedUrl: id ? `https://www.youtube.com/embed/${id}` : null, direct: false };
  }
  if (/(^|\.)youtu\.be$/.test(u.hostname)) {
    const id = u.pathname.slice(1);
    return { provider: 'YouTube', embedUrl: id ? `https://www.youtube.com/embed/${id}` : null, direct: false };
  }
  if (/(^|\.)vimeo\.com$/.test(u.hostname)) {
    const id = (u.pathname.match(/\/(\d+)/) || [])[1];
    return { provider: 'Vimeo', embedUrl: id ? `https://player.vimeo.com/video/${id}` : null, direct: false };
  }
  const known: Record<string, string> = {
    'coursera.org': 'Coursera', 'udemy.com': 'Udemy', 'linkedin.com': 'LinkedIn Learning',
    'pluralsight.com': 'Pluralsight', 'skillsoft.com': 'Skillsoft',
  };
  const match = Object.keys(known).find(k => host === k || host.endsWith(`.${k}`));
  return {
    provider: match ? known[match] : host,
    embedUrl: null,
    direct: /\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(u.pathname),
  };
}
