
import math
import matplotlib.pyplot as plt

A = 5
channels = range(1, 11)
B = []

for N in channels:
    num = A**N / math.factorial(N)
    den = sum(A**k / math.factorial(k) for k in range(N+1))
    B.append(num / den)

plt.plot(channels, B, 'o-')
plt.xlabel("Number of Channels")
plt.ylabel("Blocking Probability")
plt.title("Erlang B Formula")
plt.grid()
plt.show()
