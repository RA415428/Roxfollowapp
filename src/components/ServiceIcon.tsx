import React from 'react';
import { Users, Heart, Eye, MessageSquare, Share2, Sparkles, Rocket, Repeat, Bookmark, TrendingUp, MessageCircle, Send, Camera } from 'lucide-react';

interface ServiceIconProps {
  serviceId?: string;
  serviceType?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showBackground?: boolean;
}

export type PlatformId = 'facebook' | 'whatsapp' | 'youtube' | 'telegram' | 'instagram' | 'twitter';

export const PLATFORM_LABELS: Record<PlatformId, string> = {
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  youtube: 'YouTube',
  telegram: 'Telegram',
  instagram: 'Instagram',
  twitter: 'Twitter / X'
};

const platformIconSizes = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
  xl: 'w-6 h-6'
};

const platformContainerSizes = {
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-2xl',
  xl: 'w-14 h-14 rounded-2xl'
};

// Reusable brand-colored badge for a platform, shared between the service
// grid (ServiceIcon) and the Admin "Manage Services" platform picker.
export const PlatformBadge: React.FC<{ platform: PlatformId; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }> = ({
  platform,
  size = 'md',
  className = ''
}) => {
  const iconSize = platformIconSizes[size];
  const containerSize = platformContainerSizes[size];

  const inner = (() => {
    switch (platform) {
      case 'facebook':
        return <span className={`${iconSize} flex items-center justify-center font-serif italic font-bold text-white leading-none`}>f</span>;
      case 'whatsapp':
        return <MessageCircle className={`${iconSize} text-white`} fill="white" />;
      case 'youtube':
        return (
          <svg viewBox="0 0 24 24" className={iconSize} fill="white">
            <path d="M8 6.5v11l10-5.5-10-5.5z" />
          </svg>
        );
      case 'telegram':
        return <Send className={`${iconSize} text-white`} />;
      case 'instagram':
        return <Camera className={`${iconSize} text-white`} />;
      case 'twitter':
        return <span className={`${iconSize} flex items-center justify-center font-black text-white leading-none`}>X</span>;
      default:
        return <Sparkles className={`${iconSize} text-white`} />;
    }
  })();

  const bg = {
    facebook: '#1877F2',
    whatsapp: '#25D366',
    youtube: '#FF0000',
    telegram: '#0088CC',
    instagram: 'linear-gradient(135deg, #F58529, #DD2A7B, #8134AF, #515BD4)',
    twitter: '#000000'
  }[platform];

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 shadow-lg ${containerSize} ${className}`}
      style={{ background: bg }}
    >
      {inner}
    </div>
  );
};

export const ServiceIcon: React.FC<ServiceIconProps> = ({
  serviceId = '',
  serviceType = '',
  size = 'md',
  className = '',
  showBackground = true
}) => {
  const key = (serviceId || serviceType).toLowerCase();

  // Custom-service platform logos (fix31) take priority over the generic
  // engagement-type icons below.
  const platformMatch = (['facebook', 'whatsapp', 'youtube', 'telegram', 'instagram', 'twitter'] as PlatformId[]).find(
    (p) => key.includes(p)
  );
  if (platformMatch) {
    return <PlatformBadge platform={platformMatch} size={size} className={className} />;
  }

  let IconComponent = Sparkles;
  let gradientClass = 'from-purple-500 to-pink-500';
  let iconColorClass = 'text-purple-300';
  let glowClass = 'shadow-purple-500/20';

  if (key.includes('follower') || key === 'followers') {
    IconComponent = Users;
    gradientClass = 'from-purple-600 via-pink-600 to-indigo-600';
    iconColorClass = 'text-purple-300';
    glowClass = 'shadow-purple-500/30';
  } else if (key.includes('like') || key === 'likes') {
    IconComponent = Heart;
    gradientClass = 'from-rose-500 via-pink-500 to-red-500';
    iconColorClass = 'text-pink-300';
    glowClass = 'shadow-pink-500/30';
  } else if (key.includes('view') || key === 'views') {
    IconComponent = Eye;
    gradientClass = 'from-cyan-500 via-sky-500 to-blue-600';
    iconColorClass = 'text-sky-300';
    glowClass = 'shadow-sky-500/30';
  } else if (key.includes('comment') || key === 'comments') {
    IconComponent = MessageSquare;
    gradientClass = 'from-amber-500 via-orange-500 to-yellow-500';
    iconColorClass = 'text-amber-300';
    glowClass = 'shadow-amber-500/30';
  } else if (key.includes('share') || key === 'shares' || key.includes('boost')) {
    IconComponent = Share2;
    gradientClass = 'from-emerald-500 via-teal-500 to-emerald-600';
    iconColorClass = 'text-emerald-300';
    glowClass = 'shadow-emerald-500/30';
  } else if (key.includes('repost') || key === 'reposts') {
    IconComponent = Repeat;
    gradientClass = 'from-violet-500 via-fuchsia-500 to-pink-600';
    iconColorClass = 'text-fuchsia-300';
    glowClass = 'shadow-fuchsia-500/30';
  } else if (key.includes('save') || key === 'saves') {
    IconComponent = Bookmark;
    gradientClass = 'from-blue-500 via-indigo-500 to-cyan-500';
    iconColorClass = 'text-indigo-300';
    glowClass = 'shadow-indigo-500/30';
  } else if (key.includes('reach') || key.includes('impression') || key.includes('visit')) {
    IconComponent = TrendingUp;
    gradientClass = 'from-amber-500 via-rose-500 to-purple-600';
    iconColorClass = 'text-rose-300';
    glowClass = 'shadow-rose-500/30';
  }

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
    xl: 'w-6 h-6'
  };

  const containerSizes = {
    sm: 'w-7 h-7 rounded-lg',
    md: 'w-9 h-9 rounded-xl',
    lg: 'w-11 h-11 rounded-2xl',
    xl: 'w-14 h-14 rounded-2xl'
  };

  if (!showBackground) {
    return <IconComponent className={`${iconSizes[size]} ${iconColorClass} ${className}`} />;
  }

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 bg-gradient-to-tr ${gradientClass} p-0.5 shadow-lg ${glowClass} ${containerSizes[size]} ${className}`}
    >
      <div className="w-full h-full bg-slate-950/90 rounded-[inherit] flex items-center justify-center backdrop-blur-sm">
        <IconComponent className={`${iconSizes[size]} ${iconColorClass}`} />
      </div>
    </div>
  );
};
