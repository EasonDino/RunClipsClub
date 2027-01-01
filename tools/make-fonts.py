"""把繁中字型裁成畫面標籤與常見地名用字。需要：pip install fonttools brotli，字型來自 @fontsource 套件。
用法：python3 tools/make-fonts.py <node_modules/@fontsource>"""
import subprocess, sys, pathlib
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent.parent / 'vendor/fonts'
chars = '0123456789.:-/… ©' \
 '每公里配速合計最快總時間移動跑步里程信義大安敦化仁愛忠孝' \
 '總里程時間移動平均配速公最快起終點範例：｜・，。（）' \
 '向旁邊里程塔寺廟景觀部落農場林道步賞櫻花楓葉日出夕陽光星期一號站前後左右內外長短快慢' \
 '日月潭環湖晨跑夜早上下午晚安週末長距離節奏間歇恢復輕鬆馬拉松半全超鐵人賽第次個天年春夏秋冬新' \
 '台臺北中南東西基隆桃園竹苗栗彰化投雲林嘉義高雄屏宜蘭花蓮澎金門連江縣市區鄉鎮村路街山河海溪川橋公園大學小國家校場操田徑' \
 '稻埕河濱自行車道步淡水關渡社子島陽明象擎崙草嶺古武合歡太魯閣愛國際城堡京都大阪東京名古屋渡富士神戶' \
 '一二三四五六七八九十百千我們的和與在跑者團練完初挑戰紀錄目標出發回到風雨晴熱冷好友生快樂健康'
for pkg, name in (('noto-sans-tc', 'rcc-sans'),):
    f = src / pkg / 'files' / f'{pkg}-chinese-traditional-700-normal.woff2'
    subprocess.run([sys.executable, '-m', 'fontTools.subset', str(f), f'--text={chars}', '--flavor=woff2', '--layout-features=', f'--output-file={out / (name + ".woff2")}'], check=True)
(out / 'chars.js').write_text('// 由 tools/make-fonts.py 產生：內建繁中字型涵蓋的字\nexport const CHARS = ' + repr(''.join(dict.fromkeys(chars))) + ';\n', encoding='utf-8')
