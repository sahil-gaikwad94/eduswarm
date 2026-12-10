/**
 * Staged-context chips for the Dean composer (§6.1) plus the transcript
 * rendering of attachments/tutorials already sent. Extracted file text is
 * never rendered here — chips show name, kind and size only; images show
 * their thumbnail.
 */
import { BookOpen, FileText, Image as ImageIcon, X } from 'lucide-react';
import { cx } from '../lib/format';
import {
  formatFileSize,
  type DeanAttachmentRef, type DeanTutorialRef, type StagedFile,
} from '../lib/chatFiles';

function FileKindIcon({ kind, size = 13 }: { kind: string | null; size?: number }) {
  return kind === 'image'
    ? <ImageIcon size={size} />
    : <FileText size={size} />;
}

export function StagedFileChips({ files, onRemove }: {
  files: StagedFile[];
  onRemove: (clientId: string) => void;
}) {
  if (!files.length) return null;
  return (
    <div className="dean-staged" aria-label="Attached files">
      {files.map((file) => (
        <span
          key={file.clientId}
          className={cx('dean-attach-chip', file.status === 'error' && 'error')}
          title={file.status === 'error' ? file.error : file.name}
        >
          {file.kind === 'image' && file.objectUrl ? (
            <img className="dean-attach-thumb" src={file.objectUrl} alt="" loading="lazy" decoding="async" />
          ) : (
            <FileKindIcon kind={file.kind} />
          )}
          <span className="dean-attach-name">{file.name}</span>
          {file.status === 'uploading' && <span className="spinner dean-attach-spinner" aria-hidden />}
          {file.status === 'ready' && <span className="dean-attach-meta">{formatFileSize(file.size)}</span>}
          {file.status === 'error' && file.error && <span className="dean-attach-reason">{file.error}</span>}
          <button
            type="button"
            className="icon-btn dean-attach-remove"
            onClick={() => onRemove(file.clientId)}
            aria-label={`Remove ${file.name}`}
          >
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}

export function StagedTutorialChips({ tutorials, onRemove }: {
  tutorials: DeanTutorialRef[];
  onRemove: (topicId: string) => void;
}) {
  if (!tutorials.length) return null;
  return (
    <div className="dean-staged" aria-label="Attached tutorials">
      {tutorials.map((tutorial) => (
        <span key={tutorial.topicId} className="dean-attach-chip tutorial">
          <BookOpen size={13} />
          <span className="dean-attach-name">{tutorial.title}</span>
          {tutorial.module && <span className="dean-attach-meta">{tutorial.module}</span>}
          <button
            type="button"
            className="icon-btn dean-attach-remove"
            onClick={() => onRemove(tutorial.topicId)}
            aria-label={`Remove ${tutorial.title}`}
          >
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}

/** Transcript chips inside a sent user bubble (never the extracted text). */
export function MessageAttachments({ attachments, tutorials }: {
  attachments?: DeanAttachmentRef[];
  tutorials?: DeanTutorialRef[];
}) {
  if (!attachments?.length && !tutorials?.length) return null;
  return (
    <div className="dean-msg-attachments">
      {(attachments || []).map((attachment) => {
        const src = attachment.imageDataUrl || attachment.objectUrl;
        const dims = attachment.width && attachment.height
          ? `${attachment.width}×${attachment.height}`
          : '';
        const meta = [attachment.kind, dims, formatFileSize(attachment.size)].filter(Boolean).join(' · ');
        return (
          <span key={attachment.id} className="dean-msg-attach">
            {attachment.kind === 'image' && src ? (
              <img
                className="dean-msg-attach-img"
                src={src}
                alt={attachment.name}
                loading="lazy"
                decoding="async"
                width={attachment.width || undefined}
                height={attachment.height || undefined}
                style={attachment.width && attachment.height ? { aspectRatio: `${attachment.width} / ${attachment.height}` } : undefined}
              />
            ) : (
              <FileKindIcon kind={attachment.kind} />
            )}
            <span className="dean-attach-name">{attachment.name}</span>
            {meta && <span className="dean-msg-attach-meta">{meta}</span>}
          </span>
        );
      })}
      {(tutorials || []).map((tutorial) => (
        <span key={tutorial.topicId} className="dean-msg-attach">
          <BookOpen size={13} />
          <span className="dean-attach-name">{tutorial.title}</span>
          {tutorial.module && <span className="dean-msg-attach-meta">{tutorial.module}</span>}
        </span>
      ))}
    </div>
  );
}

/** Dashed-ink drop overlay over the chat stage (§2 revisions). */
export function ChatDropOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="dean-drop-overlay" aria-hidden>
      <span>Drop files to attach</span>
    </div>
  );
}
