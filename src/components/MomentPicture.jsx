const withPublicUrl = (path) => `${process.env.PUBLIC_URL || ''}${path}`;

function MomentPicture({ moment, sizes, priority = false, className = '' }) {
  const fullJpg = withPublicUrl(moment.src);
  const fullWebp = moment.webp ? withPublicUrl(moment.webp) : null;
  const smJpg = moment.src800 ? withPublicUrl(moment.src800) : null;
  const smWebp = moment.webp800 ? withPublicUrl(moment.webp800) : null;

  const webpSrcSet =
    fullWebp && smWebp
      ? `${smWebp} 800w, ${fullWebp} ${moment.width}w`
      : fullWebp || undefined;

  const jpgSrcSet =
    smJpg ? `${smJpg} 800w, ${fullJpg} ${moment.width}w` : undefined;

  return (
    <picture>
      {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
      <img
        src={fullJpg}
        srcSet={jpgSrcSet}
        sizes={sizes}
        width={moment.width}
        height={moment.height}
        alt={moment.alt}
        className={className}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
      />
    </picture>
  );
}

export default MomentPicture;
