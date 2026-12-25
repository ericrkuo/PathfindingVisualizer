import {
  aStar, bidirectional, breadthFirst, depthFirst, dijkstra, greedyBestFirst, iterativeDeepening,
} from "./search.js";

export const algorithms = {
  astar: {
    name: "A* Search",
    short: "A* Search",
    run: aStar,
    optimal: true,
    time: "O((V + E) log V)",
    description:
      "The A* algorithm guarantees the shortest path. " +
      "The algorithm is similar to Dijkstra's algorithm and Breadth-First Search, but A* differs by using heuristics to essentially plan ahead at each step so a more optimal decision is made. " +
      "The algorithm uses a function f(n) = g(n) + h(n), where f(n) is the total estimated cost of the path through node n, which we will be using to compare and order nodes in the priority queue. " +
      "g(n) is the exact cost from the start node to n. h(n) is the heuristic part, it is the estimated cost from n to the finish node. " +
      "Calculating h(n) can be done using Manhattan, Euclidean, or Diagonal distance. We will be using the Manhattan distance. " +
      "One neat fact about A* is that if h(n) = 0, A* becomes Dijkstra's algorithms.",
  },
  dijkstra: {
    name: "Dijkstra's Algorithm",
    short: "Dijkstra",
    run: dijkstra,
    optimal: true,
    time: "O((V + E) log V)",
    description:
      "Dijkstra's algorithm guarantees the shortest path. " +
      "It is a greedy algorithm that explores unvisited nodes that have the smallest distance from the starting node. " +
      "The distance/edge weight from one neighbouring node to another is 1. " +
      "A limitation of Dijkstra's algorithm is that the edge weights have to have a non-negative value.",
  },
  bfs: {
    name: "Breadth-First Search",
    short: "BFS",
    run: breadthFirst,
    optimal: true,
    time: "O(V + E)",
    description:
      "The Breadth-First Search algorithm guarantees the shortest path. " +
      "It explores all nodes by layers, or in other words, exploring all the neighbouring nodes at a certain level before moving to the next-level neighbour nodes.",
  },
  dfs: {
    name: "Depth-First Search",
    short: "DFS",
    run: depthFirst,
    optimal: false,
    time: "O(V + E)",
    description:
      "The Depth-First Search algorithm does not guarantee the shortest path. " +
      "Depth-First search traverses a maze as deep as far as possible and then comes back to a node to repeat the whole process of going as deep as possible again.",
  },
  iddfs: {
    name: "Iterative Deepening DFS",
    short: "IDDFS",
    run: iterativeDeepening,
    optimal: true,
    time: "O(V (V + E))",
    description:
      "The IDDFS algorithm does not guarantee the shortest path. " +
      "IDDFS is a depth limited version of depth-first search that is run-repeatedly with increasing depth limits until the goal is found.",
    gridNote: "This implementation does guarantee a shortest path. Every move costs one step, and the search tries every smaller depth limit first.",
  },
  greedy: {
    name: "Greedy Best-First Search",
    short: "Greedy",
    run: greedyBestFirst,
    optimal: false,
    time: "O((V + E) log V)",
    description:
      "Greedy Best-First Search Algorithm does not guarantee the shortest path. " +
      "It is similar to A*, but the only difference is that f(n) = h(n), so the algorithm evaluates nodes by using only the heuristic function as a guide towards the finish node.",
  },
  bidirectional: {
    name: "Bidirectional BFS",
    short: "Bi-BFS",
    run: bidirectional,
    optimal: true,
    time: "O(V + E)",
    description:
      "Bidirectional Breadth-First Search Algorithm guarantees the shortest path. " +
      "It performs Breadth-First Search on both the start and finish nodes and terminates when the two searches intersect with one another.",
  },
};
