function HeartIcon({ className = '', size = 16 }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 20.6c-.4-.3-8.5-7.4-8.5-12.5 0-3 2.3-5.3 5.1-5.3 1.7 0 3.1.9 3.4 2.1.3-1.2 1.7-2.1 3.4-2.1 2.8 0 5.1 2.3 5.1 5.3 0 5.1-8.1 12.2-8.5 12.5Z" />
    </svg>
  );
}

export default HeartIcon;
