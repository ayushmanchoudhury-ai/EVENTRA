import React, { useState } from 'react';
import { Calendar } from 'lucide-react';

interface EventCoverImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
}

export const EventCoverImage: React.FC<EventCoverImageProps> = ({
  src,
  alt,
  category,
  className = 'h-44 w-full',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#151D30] via-[#1B253D] to-[#261D45]`}
      >
        <div className="ep-grid-bg absolute inset-0 opacity-60" />
        <Calendar className="relative h-8 w-8 text-[#5865F2]/80" />
        {category && (
          <span className="relative mt-2 text-xs font-medium text-[#94A3B8]">{category}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} object-cover`}
    />
  );
};
