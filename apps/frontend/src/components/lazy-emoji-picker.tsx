"use client";

import React, { useEffect, useState } from "react";

type PickerComponent = React.ComponentType<{
  data: unknown;
  onEmojiSelect: (emoji: any) => void;
  searchPosition?: string;
  onClickOutside?: () => void;
}>;

type CachedEmojiModules = {
  Picker: PickerComponent;
  data: unknown;
};

let cachedModules: CachedEmojiModules | null = null;
let loadPromise: Promise<CachedEmojiModules> | null = null;

const loadEmojiModules = () => {
  if (cachedModules) return Promise.resolve(cachedModules);
  if (!loadPromise) {
    loadPromise = Promise.all([
      import("@emoji-mart/react"),
      import("@emoji-mart/data/sets/14/twitter.json"),
    ]).then(([pickerMod, dataMod]) => {
      cachedModules = {
        Picker: pickerMod.default as PickerComponent,
        data: dataMod.default,
      };
      return cachedModules;
    });
  }
  return loadPromise;
};

type LazyEmojiPickerProps = {
  onEmojiSelect: (emoji: any) => void;
  onClickOutside: () => void;
};

const LazyEmojiPicker = React.memo(
  ({ onEmojiSelect, onClickOutside }: LazyEmojiPickerProps) => {
    const [modules, setModules] = useState<CachedEmojiModules | null>(
      cachedModules,
    );

    useEffect(() => {
      if (modules) return;
      let active = true;
      loadEmojiModules().then((loaded) => {
        if (active) setModules(loaded);
      });
      return () => {
        active = false;
      };
    }, [modules]);

    if (!modules) return null;

    const { Picker, data } = modules;
    return (
      <Picker
        data={data}
        onEmojiSelect={onEmojiSelect}
        searchPosition="sticky"
        onClickOutside={onClickOutside}
      />
    );
  },
);

LazyEmojiPicker.displayName = "LazyEmojiPicker";

export default LazyEmojiPicker;
