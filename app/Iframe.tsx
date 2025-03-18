import React from 'react';

interface IframeProps {
  src: string;
  width?: string;
  height?: string;
  sandbox?: string;
  loading?: 'lazy' | 'eager';
  title?: string;
}

const Iframe: React.FC<IframeProps> = ({ src, width = '600', height = '400', sandbox, loading = 'lazy', title = 'Embedded Content' }) => {
  return (
    <iframe
      src={src}
      width={width}
      height={height}
      sandbox={sandbox}
      loading={loading}
      title={title}
      style={{ border: 0 }}
      allowFullScreen
      aria-hidden="false"
      tabIndex={0}
    />
  );
};

export default Iframe;