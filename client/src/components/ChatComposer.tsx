import { useRef, useState } from "react";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

export function ChatComposer({
  placeholder,
  onSend,
  allowImages = false,
  imageLabel = "Choose image",
  disabled = false
}: {
  placeholder: string;
  onSend: (content: string, imageUrl?: string) => Promise<void> | void;
  allowImages?: boolean;
  imageLabel?: string;
  disabled?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [localError, setLocalError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setLocalError("Please choose an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setLocalError("Please choose an image under 2 MB.");
      event.target.value = "";
      return;
    }

    setLocalError("");
    setImageName(file.name);
    setImageUrl(await fileToDataUrl(file));
  }

  function clearSelectedImage() {
    setImageUrl("");
    setImageName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if ((!content.trim() && !imageUrl.trim()) || disabled) {
      return;
    }

    setSending(true);
    setLocalError("");
    try {
      await onSend(content, imageUrl.trim() || undefined);
      setContent("");
      clearSelectedImage();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <div className="composer-fields">
        <input
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={placeholder}
          maxLength={1000}
          disabled={disabled}
        />
        {allowImages ? (
          <div className="composer-image-row">
            <input
              ref={fileInputRef}
              className="composer-file-input"
              type="file"
              accept="image/*"
              onChange={(event) => void handleFileChange(event)}
              disabled={disabled}
            />
            <button className="secondary-button" type="button" onClick={() => fileInputRef.current?.click()} disabled={disabled}>
              {imageLabel}
            </button>
            <span className="section-label">{imageName || "No image selected"}</span>
            {imageUrl ? (
              <button className="secondary-button" type="button" onClick={clearSelectedImage} disabled={disabled}>
                Clear
              </button>
            ) : null}
          </div>
        ) : null}
        {localError ? <span className="error-text">{localError}</span> : null}
      </div>
      <button type="submit" disabled={sending || disabled}>
        Send
      </button>
    </form>
  );
}
