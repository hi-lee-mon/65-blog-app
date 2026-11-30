"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { css } from "../../styled-system/css";

// 指やトラックパッドの細かな揺れで、ヘッダーが出たり消えたりしないようにする
const SCROLL_THRESHOLD = 8;

// iOS Safari の引っぱる動きでは、スクロール量が 0 未満や最大値より大きくなる
function getScrollY() {
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(Math.min(window.scrollY, maxY), 0);
}

export function AutoHideHeader({ children }: { children: ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    // 開いた時点の位置を記録
    let lastY = getScrollY();

    function handleScroll() {
      // いまのスクロール位置
      const y = getScrollY();
      // 変化量を計算
      const delta = y - lastY;
      // 移動量が指定未満なら、指の揺れとみなして何もしない。
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;

      // 要素自体の高さを返す(offsetHeigはmarginを除いたBOXの高さを返す)
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      // 下方向への移動かつheaderの高さ以上のスクロールをしたら隠す
      setIsHidden(delta > 0 && y > headerHeight);
      // 次に比べるために現在位置をメモし直す。
      lastY = y;
    }

    // passive: true は「この関数はスクロールを止めない」という約束。
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      ref={headerRef}
      data-hidden={isHidden ? "" : undefined}
      className={css({
        position: "sticky",
        top: "0",
        // 本文の中の位置指定された部品より手前に出す。本文に正の z-index はないので 10 で足りる
        zIndex: "[10]",
        // 背景を塗らないと、下を流れる本文の文字が透けて読めなくなる
        background: "bg.default",
        borderBottomWidth: "1",
        borderColor: "border.default",
        // motionSafeは」動きを減らす設定の人には動かさない。200ms は、視線を奪わず、消えたことは分かる長さ
        _motionSafe: { transition: "[translate 200ms ease-out]" },
        // :focus-within だと、マウスで押したリンクにフォーカスが残り移動先で隠れなくなる(ちなみにフォーカスは可視化されないので原因が分かりづらい)
        // 検索フォームなどはクリックしてもフォーカスを効かせたいのでfocus-withinを使う。また押した後も開いたままにしたいメニューはfocus-withinを使う
        // 分け方は、「その見た目はマウスの操作でも出てよいか」です。出てよいなら :focus-within、キーボードのときだけ出したいなら :focus-visible を選びます。
        "&[data-hidden]:not(:has(:focus-visible))": { translate: "[0 -100%]" },
      })}
    >
      {children}
    </header>
  );
}
