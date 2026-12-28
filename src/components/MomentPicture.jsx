const resolveUrl = (path) => {
  if (!path) return '';
  if (/^(blob:|data:|https?:)/.test(path)) return path;
  return `${process.env.PUBLIC_URL || ''}${path}`;
};

function MomentPicture({ moment, sizes, priority = false, className = '' }) {
  const isVideo = moment.mediaType === 'video';

  if (isVideo) {
    const videoSrc = resolveUrl(moment.src);
    const previewSrc = videoSrc.includes('#') ? videoSrc : `${videoSrc}#t=0.5`;

    return (
      <>
        <video
          src={previewSrc}
          width={moment.width}
          height={moment.height}
          className={className}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          aria-label={moment.alt}
        />
        <span className="video-badge" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
          <span>Video</span>
        </span>
      </>
    );
  }

  const imageSrc = resolveUrl(moment.src);
  const smSrc = moment.src800 ? resolveUrl(moment.src800) : null;
  const isExternalOrBlob = /^(blob:|data:)/.test(imageSrc);

  const srcSet =
    !isExternalOrBlob && smSrc
      ? `${smSrc} 800w, ${imageSrc} ${moment.width}w`
      : undefined;

  return (
    <img
      src={imageSrc}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      width={moment.width}
      height={moment.height}
      alt={moment.alt}
      className={className}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
    />
  );
}

export default MomentPicture;
