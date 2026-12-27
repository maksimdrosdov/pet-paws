import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { AppState, Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { demoProfile, localMinute, resolveScene } from '@/domain/schedule';

const frames = {
  day: require('../../assets/pet_day.png'),
  night: require('../../assets/pet_night.png'),
};

export default function HomeScreen() {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') setNow(new Date());
      });
      return () => listener.remove();
    }, []),
  );
  const { light } = resolveScene(demoProfile, localMinute(now));
  const russian = Intl.DateTimeFormat().resolvedOptions().locale.startsWith('ru');

  return (
    <SafeAreaView className="flex-1 bg-amber-50 dark:bg-slate-950">
      <StatusBar style="auto" />
      <View className="flex-1 items-center justify-center gap-6 px-6">
        <Text
          accessibilityRole="header"
          className="text-center text-3xl font-bold text-slate-900 dark:text-white"
        >
          Pet Paws
        </Text>
        <Image
          accessibilityRole="image"
          accessibilityLabel={russian ? 'Рыжий кот у окна' : 'A ginger cat by the window'}
          className="aspect-[2/1] w-full max-w-lg rounded-3xl"
          resizeMode="cover"
          source={frames[light]}
        />
      </View>
    </SafeAreaView>
  );
}
