"""Собирает сайт из страницы-сводки: python3 build.py <index.html> <папка img>"""
import os, re, shutil, sys
src, imgs = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
s = open(src, encoding="utf-8").read()
player = open(os.path.join(here, "player.html"), encoding="utf-8").read()
head = '<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:,">'
s = re.sub(r'<meta name="claude:search"[^>]*>', "", s)
s = s.replace("</title>", "</title>\n" + head, 1)
s = s.replace("Смотреть в Telegram</span>", "Смотреть</span>").replace("▶ Смотреть видео в Telegram", "▶ Смотреть видео")
i = s.rindex("</body>")
s = s[:i] + player + s[i:]
names = sorted(set(re.findall(r'src="img/([^"/]+)"', s)))
missing = [n for n in names if not os.path.isfile(os.path.join(imgs, n))]
if missing:
    sys.exit("Нет файлов: " + ", ".join(missing))
out = os.path.join(here, "img")
if os.path.realpath(out) == os.path.realpath(imgs):
    sys.exit("Папка с фото должна быть вне репозитория")
shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)
for n in names:
    shutil.copy(os.path.join(imgs, n), out)
open(os.path.join(here, "index.html"), "w", encoding="utf-8").write(s)
print("ok", len(names), "фото")
