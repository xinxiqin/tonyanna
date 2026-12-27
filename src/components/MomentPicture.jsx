const resolveUrl = (path) => {
  if (!path) return '';
  if (/^(blob:|data:|https?:)/.test(path)) return path;
  return `${process.env.PUBLIC_URL || ''}${path}`;
};

function MomentPicture({ moment, sizes, priority = false, className = '' }) {
  const fullSrc = resolveUrl(moment.src);
  const smSrc = moment.src800 ? resolveUrl(moment.src800) : null;
  const isExternalOrBlob = /^(blob:|data:)/.test(fullSrc);

  const srcSet =
    !isExternalOrBlob && smSrc
      ? `${smSrc} 800w, ${fullSrc} ${moment.width}w`
      : undefined;

  return (
    <img
      src={fullSrc}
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
