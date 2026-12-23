import deer1Url from "@/assets/christmas/deer_1.webp";
import deer2Url from "@/assets/christmas/deer_2.webp";
import deer3Url from "@/assets/christmas/deer_3.webp";
import flake1Url from "@/assets/christmas/flake_1.webp";
import flake2Url from "@/assets/christmas/flake_2.webp";
import flake3Url from "@/assets/christmas/flake_3.webp";
import flake4Url from "@/assets/christmas/flake_4.webp";
import garlandUrl from "@/assets/christmas/garland.webp";
import hatUrl from "@/assets/christmas/hat.webp";
import sleighBodyUrl from "@/assets/christmas/sleigh_body.webp";
import snowbankUrl from "@/assets/christmas/snowbank.webp";
import snowmanUrl from "@/assets/christmas/snowman.webp";
import treeUrl from "@/assets/christmas/tree.webp";
import xiaoUuSantaUrl from "@/assets/christmas/xiao_uu_santa.webp";

export const CHRISTMAS_ASSETS = {
  garland: garlandUrl,
  snowbank: snowbankUrl,
  tree: treeUrl,
  snowman: snowmanUrl,
  xiaoUuSanta: xiaoUuSantaUrl,
  hat: hatUrl,
  sleighBody: sleighBodyUrl,
  deer1: deer1Url,
  deer2: deer2Url,
  deer3: deer3Url,
  flakes: [flake1Url, flake2Url, flake3Url, flake4Url] as const,
} as const;
