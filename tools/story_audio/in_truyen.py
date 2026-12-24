"""In truyện để viết kịch bản: python -X utf8 tools/story_audio/in_truyen.py 5-2 5-22   (câu đánh số từ 0, ⟦n⟧ = lời thoại thứ n)"""
import sys, re
import gen_story_audio as g
S = g.stories()
lv, a = sys.argv[1].split("-")
for u in range(int(a), int(sys.argv[2].split("-")[1]) + 1):
    k = "%s-%d" % (lv, u)
    n = q = 0
    print("##", k, S[k]["t"])
    for p in S[k]["p"]:
        for x in p:
            def f(m):
                global q
                q += 1
                return "⟦%d⟧“" % q
            print(n, re.sub("“", f, x[0]))
            n += 1
