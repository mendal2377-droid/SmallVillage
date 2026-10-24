"""Chapter 02's timeline, shared by the edit (film02_edit.py) and the music (film02_music.py): the first frame of each
section of the film at 24 fps, and the same in seconds. Change shot lengths here and in the shot scripts together.
"""
FPS = 24
STUDY, SWIRL = 1, 361
CHILD = 505                       # beats 1-3: film02_childhood.py, 1308 frames
FIGHT = CHILD + 516               # 2A
SWING = FIGHT + 120               # the cut from the raised stick (2B) to 欢哥 hurt (2C)
FREEZE = FIGHT + 192              # 2D
HIDE = CHILD + 780                # 3A
MEAL = HIDE + 288                 # 3D
SCHOOL = CHILD + 1308             # beat 4: film02_school.py, 504 frames
ROADS = SCHOOL + 504              # beat 5: film02_roads.py, 408 frames
CITY = ROADS + 408                # 6A-6E: film02_adult.py frames 1-480
DEBT = CITY + 480                 # 6F-6H: adult 481-792
YEAR = DEBT + 312                 # 6L, 6I: adult 793-1032
HOME = YEAR + 240                 # 6J: film02_home.py, 96 frames
SHOP = HOME + 96                  # 6K: adult 1033-1176
NOW = SHOP + 144                  # 7A, 7K, 7B, 7D: adult 1177-1872
KIND = NOW + 96                   # 7K the neighbour's box
STREET = NOW + 216                # 7B the plane
RISE = NOW + 432                  # 7D the town lights up
ENDING = NOW + 696                # film_ending.py --ch02, 144 frames, then a hold under the closing words and title
END = ENDING + 300


def sec(frame):
    return (frame - 1) / FPS
