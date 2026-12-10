

import numpy as np
import matplotlib.pyplot as plt

i = 2
j = 1
R = 1
S = 420
n = 4

N = i*i + i*j + j*j
D = R * np.sqrt(3*N)
C = S / N
SI = 10*np.log10((D/R)**n / 6)

print("Cluster Size:", N)
print("Reuse Distance:", D, "km")
print("Channels per Cell:", C)
print("S/I Ratio:", SI, "dB")

plt.bar(["Cluster Size", "Capacity", "S/I"], [N, C, SI])
plt.title("Frequency Reuse")
plt.show()
