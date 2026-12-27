const withPublicUrl = (path) => `${process.env.PUBLIC_URL || ''}${path}`;

function MomentPicture({ moment, sizes, priority = false, className = '' }) {
  const fullJpg = withPublicUrl(moment.src);
  const smJpg = moment.src800 ? withPublicUrl(moment.src800) : null;

  const jpgSrcSet = smJpg ? `${smJpg} 800w, ${fullJpg} ${moment.width}w` : undefined;

  return (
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
  );
}

export default MomentPicture;
