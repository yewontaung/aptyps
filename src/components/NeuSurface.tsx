import React from 'react';
import {
  Pressable,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';

interface NeuCardProps {
  children: React.ReactNode;
  variant?: 'raised' | 'debossed';
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Dark Matte Neumorphism container (#1E222A) with subtle top-left bevel
 * and bottom-right shadow so raised and debossed surfaces read cleanly on both iOS and Android.
 */
export function NeuCard({
  children,
  variant = 'raised',
  className = '',
  style,
}: NeuCardProps) {
  const isRaised = variant === 'raised';
  return (
    <View
      className={`rounded-2xl ${className}`}
      style={[
        {
          backgroundColor: isRaised ? '#222731' : '#171A21',
          borderTopWidth: 1,
          borderLeftWidth: 1,
          borderBottomWidth: 1,
          borderRightWidth: 1,
          borderTopColor: isRaised ? '#2F3644' : '#111318',
          borderLeftColor: isRaised ? '#2F3644' : '#111318',
          borderBottomColor: isRaised ? '#12151B' : '#2A303C',
          borderRightColor: isRaised ? '#12151B' : '#2A303C',
          shadowColor: '#0A0C10',
          shadowOffset: isRaised
            ? { width: 5, height: 6 }
            : { width: 0, height: 0 },
          shadowOpacity: isRaised ? 0.55 : 0,
          shadowRadius: isRaised ? 10 : 0,
          elevation: isRaised ? 6 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface NeuButtonProps {
  children: React.ReactNode;
  onPress: () => void;
  variant?: 'default' | 'coral' | 'debossed';
  className?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function NeuButton({
  children,
  onPress,
  variant = 'default',
  className = '',
  disabled = false,
  style,
}: NeuButtonProps) {
  const bg =
    variant === 'coral'
      ? '#EF4444'
      : variant === 'debossed'
      ? '#171A21'
      : '#232833';

  const bgClass =
    variant === 'coral'
      ? 'bg-[#EF4444]'
      : variant === 'debossed'
      ? 'bg-[#171A21]'
      : 'bg-[#232833]';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`rounded-2xl active:opacity-80 ${bgClass} ${className}`}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderTopWidth: 1,
          borderLeftWidth: 1,
          borderBottomWidth: 1,
          borderRightWidth: 1,
          borderTopColor:
            variant === 'coral'
              ? '#FB7185'
              : pressed || variant === 'debossed'
              ? '#111318'
              : '#323948',
          borderLeftColor:
            variant === 'coral'
              ? '#FB7185'
              : pressed || variant === 'debossed'
              ? '#111318'
              : '#323948',
          borderBottomColor:
            variant === 'coral'
              ? '#991B1B'
              : pressed || variant === 'debossed'
              ? '#2D3442'
              : '#11141A',
          borderRightColor:
            variant === 'coral'
              ? '#991B1B'
              : pressed || variant === 'debossed'
              ? '#2D3442'
              : '#11141A',
          shadowColor: variant === 'coral' ? '#EF4444' : '#090B0F',
          shadowOffset: { width: 4, height: 5 },
          shadowOpacity: pressed ? 0.15 : 0.45,
          shadowRadius: variant === 'coral' ? 12 : 8,
          elevation: pressed ? 1 : 6,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}
