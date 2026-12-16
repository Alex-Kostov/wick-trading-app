import RedHatMono_400Regular from '../../assets/fonts/RedHatMono_400Regular.ttf';
import RedHatMono_500Medium from '../../assets/fonts/RedHatMono_500Medium.ttf';
import RedHatMono_600SemiBold from '../../assets/fonts/RedHatMono_600SemiBold.ttf';
import RedHatText_400Regular from '../../assets/fonts/RedHatText_400Regular.ttf';
import RedHatText_600SemiBold from '../../assets/fonts/RedHatText_600SemiBold.ttf';
import RedHatText_700Bold from '../../assets/fonts/RedHatText_700Bold.ttf';

export const FONTS = {
  RedHatMono_400Regular,
  RedHatMono_500Medium,
  RedHatMono_600SemiBold,
  RedHatText_400Regular,
  RedHatText_600SemiBold,
  RedHatText_700Bold,
};

export const TEXT_FONT = {
  400: 'RedHatText_400Regular',
  600: 'RedHatText_600SemiBold',
  700: 'RedHatText_700Bold',
} as const;

/** Every number uses the mono face, so digits never shift as prices change. */
export const MONO_FONT = {
  400: 'RedHatMono_400Regular',
  500: 'RedHatMono_500Medium',
  600: 'RedHatMono_600SemiBold',
} as const;
