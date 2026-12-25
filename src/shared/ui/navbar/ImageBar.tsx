import { useInterpolatedValue } from "@shared/lib/animation";
import { useBarHeight } from "@shared/lib/bars";
import { useScroll } from "@shared/lib/scroll";
import { useTheme } from "@shared/lib/theme";
import React from "react";
import { StyleSheet, ViewProps } from "react-native";
import Animated, {
  Extrapolation,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CompoundRootProps, createCompound, slot } from "../../lib/slots";
import { Image } from "../image";
import {
  BarSurfaceContext,
  bottomRadiusStyle,
  IBarAppearanceProps,
  resolveBarBackground,
} from "./bar-appearance";
import { IMAGE_BAR_MAX_STRETCH, imageBarFrame } from "./image-bar-geometry";
import { TImageBarScrim } from "./image-bar-scrim";
import { ImageBarScrim } from "./ImageBarScrim";
import { useNavbar } from "./navbar-bar";

/** Скругление нижних углов по умолчанию, px. */
const DEFAULT_RADIUS = 24;

/** Схлопывается при скролле, поэтому требует ScrollProvider выше по дереву */
export interface IImageBarProps extends ViewProps, IBarAppearanceProps {
  uri?: string;
  height?: number;
  safeArea?: boolean;
  /** Прозрачность картинки в свёрнутой шапке. По умолчанию 1. */
  activeScrollOpacity?: number;
  /**
   * Затемнение сверху под заголовком и кнопками: белый контент читается на
   * любом фото и в свёрнутой шапке. По умолчанию `true`; `false` — выключить,
   * объект — свои цвет и плотность.
   */
  scrim?: TImageBarScrim;
}

const imageBarSlots = {
  /** Image кита: скелетон на загрузке и фолбэк при ошибке из коробки. */
  image: slot.of(Image, { always: true }),
};

const ImageBarRoot = ({
  props,
  slots,
  content,
}: CompoundRootProps<IImageBarProps, typeof imageBarSlots>) => {
  const {
    uri,
    height = 250,
    activeScrollOpacity = 1,
    scrim = true,
    safeArea,
    style,
    background,
    bottomRadius = DEFAULT_RADIUS,
    ...rest
  } = props;
  const { colors } = useTheme();
  const navbar = useNavbar();
  const barHeight = useBarHeight(navbar);
  const { offsetY: scrollY } = useScroll();
  const insets = useSafeAreaInsets();
  const { image } = slots;

  const top = safeArea ? insets.top : 0;

  // EXTEND сверху: на bounce картинка растягивается, как у нативного хедера
  const imageHeight = useInterpolatedValue(
    scrollY,
    [0, height - barHeight, height - barHeight],
    [height, barHeight, barHeight],
    Extrapolation.EXTEND,
  );
  const imageOpacity = useInterpolatedValue(
    scrollY,
    [0, (height - barHeight) / 2, height - barHeight],
    [1, 1, activeScrollOpacity],
  );

  // Высота слоёв постоянна, шапка меняется трансформами — без перераскладки
  // и перерисовки картинки с затемнением на каждом кадре скролла.
  const clipStyle = useAnimatedStyle(
    () => ({
      opacity: imageOpacity.value,
      transform: [
        { translateY: imageBarFrame(imageHeight.value, height).clipShift },
      ],
    }),
    [height, imageHeight, imageOpacity],
  );
  const imageStyle = useAnimatedStyle(() => {
    const { contentShift, imageScale } = imageBarFrame(
      imageHeight.value,
      height,
    );

    return { transform: [{ translateY: contentShift }, { scale: imageScale }] };
  }, [height, imageHeight]);
  const scrimStyle = useAnimatedStyle(() => {
    const { contentShift, scrimScale } = imageBarFrame(
      imageHeight.value,
      height,
    );

    return {
      transform: [{ translateY: contentShift }, { scaleY: scrimScale }],
    };
  }, [height, imageHeight]);

  const backgroundColor = resolveBarBackground(background, colors);
  const radiusStyle = bottomRadiusStyle(bottomRadius);

  return (
    <Animated.View
      onLayout={navbar.onLayout}
      style={[
        StyleSheet.absoluteFill,
        SS.containerStyle,
        radiusStyle,
        {
          backgroundColor,
          paddingTop: top,
        },
        style,
      ]}
      {...rest}
    >
      {(!!uri || image.present) && (
        <Animated.View
          style={[
            SS.clip,
            { height: height * IMAGE_BAR_MAX_STRETCH },
            radiusStyle,
            clipStyle,
          ]}
        >
          <Animated.View style={[SS.layer, { height }, imageStyle]}>
            {image.render({
              defaults: {
                url: uri,
                style: StyleSheet.absoluteFill,
              },
            })}
          </Animated.View>
          {scrim && (
            <Animated.View
              pointerEvents={"none"}
              style={[SS.layer, { height }, scrimStyle]}
            >
              <ImageBarScrim {...(scrim === true ? undefined : scrim)} />
            </Animated.View>
          )}
        </Animated.View>
      )}
      <BarSurfaceContext.Provider value={true}>
        {content}
      </BarSurfaceContext.Provider>
    </Animated.View>
  );
};

export const ImageBar = createCompound<IImageBarProps>()({
  name: "ImageBar",
  render: ImageBarRoot,
  slots: imageBarSlots,
});

const SS = StyleSheet.create({
  containerStyle: {
    bottom: "auto",
    zIndex: 1,
  },
  clip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  layer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
});
