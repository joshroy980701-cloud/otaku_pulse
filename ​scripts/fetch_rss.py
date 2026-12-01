import json
import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

SOURCES = [
    {"id": "gnn-acg", "category": "anime", "name": "巴哈姆特 GNN 動漫", "url": "https://gnn.gamer.com.tw/rss.xml"},
    {"id": "ann-news", "category": "anime", "name": "Anime News Network", "url": "https://www.animenewsnetwork.com/all/rss.xml"},
    {"id": "tw-cosplay", "category": "cosplay", "name": "台灣 Cosplay 場次速報", "url": "https://news.google.com/rss/search?q=%E5%8F%B0%E7%81%A3+Cosplay+%E5%A0%B4%E6%AC%A1+OR+CWT+OR+%E9%96%8B%E6%8B%93%E5%8B%95%E6%BC%AB%E7%A5%AD&hl=zh-TW&gl=TW&ceid=TW:zh-Hant"},
    {"id": "natalie-music", "category": "jpop", "name": "音楽ナタリー (J-POP)", "url": "https://natalie.mu/music/feed/news"},
    {"id": "jpop-tw", "category": "jpop", "name": "J-POP 演唱會與新曲情報", "url": "https://news.google.com/rss/search?q=%E6%97%A5%E6%9C%AC%E6%AD%8C%E6%89%8B+%E6%BC%94%E5%94%B1%E6%9C%83+OR+%E6%96%B0%E6%9B%B2+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant"}
]

def extract_tags(category: str, text: str) -> list[str]:
    tags = []
    if category == "cosplay":
        venue = re.search(r"(花博爭艷館|台大體育館|南港展覽館|世貿一館|高雄駁二|台中文化創意產業園區|松山文創園區|華山1914)", text)
        price = re.search(r"(NT\$\s?\d+|免費入場|單日票\s?\d+元?|\d{3}\s?元)", text, re.I)
        event = re.search(r"(CWT-?\d*|FF\d+|PF\d+|GJ\d+|Fancy Frontier)", text, re.I)
        if event:
            tags.append(f"🎭 {event.group(0).upper()}")
        tags.append(f"📍 {venue.group(0) if venue else '台灣場次（詳見內文）'}")
        tags.append(f"🎫 {price.group(0) if price else '票價依官方公告'}")
    elif category == "anime":
        if re.search(r"第二季|第2期|續篇|續作|劇場版|動畫化", text):
            tags.append("🔥 續作 / 動畫化公告")
        if re.search(r"新番|PV|視覺圖|聲優|放送", text):
            tags.append("📺 新番情報")
    elif category == "jpop":
        if re.search(r"演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋", text, re.I):
            tags.append("🎤 演唱會 / 巡演")
        if re.search(r"新曲|單曲|專輯|MV|配信|發行", text):
            tags.append("🎵 新曲發送")
    return tags

def parse_timestamp(date_str: str) -> int:
    if not date_str:
        return int(datetime.now(timezone.utc).timestamp() * 1000)
    try:
        dt = parsedate_to_datetime(date_str)
        return int(dt.timestamp() * 1000)
    except Exception:
        return int(datetime.now(timezone.utc).timestamp() * 1000)

def fetch_all():
    items = []
    headers = {"User-Agent": "Mozilla/5.0 (compatible; ACG-JPOP-RSS-Bot/1.0)"}

    for src in SOURCES:
        try:
            req = urllib.request.Request(src["url"], headers=headers)
            with urllib.request.urlopen(req, timeout=15) as resp:
                xml_data = resp.read()
            root = ET.fromstring(xml_data)

            # 支援 RSS 2.0 (<item>) 與 Atom (<entry>)
            entries = root.findall(".//item") or root.findall(".//{http://www.w3.org/2005/Atom}entry")
            for entry in entries[:15]:
                title = (entry.findtext("title") or entry.findtext("{http://www.w3.org/2005/Atom}title") or "").strip()
                link_el = entry.find("link")
                if link_el is not None:
                    link = (link_el.text or link_el.attrib.get("href") or "").strip()
                else:
                    atom_link = entry.find("{http://www.w3.org/2005/Atom}link")
                    link = atom_link.attrib.get("href", "") if atom_link is not None else ""

                desc_raw = (
                    entry.findtext("description")
                    or entry.findtext("{http://www.w3.org/2005/Atom}summary")
                    or ""
                )
                clean_summary = re.sub(r"<[^>]+>", "", desc_raw).strip()
                clean_summary = re.sub(r"\s+", " ", clean_summary)

                pub_raw = (
                    entry.findtext("pubDate")
                    or entry.findtext("{http://www.w3.org/2005/Atom}updated")
                    or ""
                )

                items.append({
                    "id": f"{src['id']}-{hash(link)}",
                    "category": src["category"],
                    "sourceName": src["name"],
                    "title": title,
                    "link": link,
                    "summary": clean_summary[:120],
                    "pubDate": parse_timestamp(pub_raw),
                    "tags": extract_tags(src["category"], f"{title} {clean_summary}")
                })
        except Exception as e:
            print(f"[WARN] Failed to fetch {src['name']}: {e}")

    items.sort(key=lambda x: x["pubDate"], reverse=True)
    os.makedirs("data", exist_ok=True)
    output = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "items": items
    }
    with open("data/feeds.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    fetch_all()
