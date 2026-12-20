import type { TopicLesson } from "../topicLessons.js";
import { linearAlgebraRewrite } from "./principal-rewrites/linear-algebra.js";
import { sequentialCircuitsRewrite } from "./principal-rewrites/sequential-circuits.js";
import { memoryHierarchyRewrite } from "./principal-rewrites/memory-hierarchy.js";
import { graphsRewrite } from "./principal-rewrites/graphs.js";
import { discreteMathematicsRewrite } from "./principal-rewrites/discrete-mathematics.js";

/**
 * Full chapter rewrites. These keys replace the earlier entries in
 * TOPIC_LESSONS (spread last) and keep the same topic ids.
 */
export const principalRewrites: Record<string, TopicLesson> = {
  ...linearAlgebraRewrite,
  ...sequentialCircuitsRewrite,
  ...memoryHierarchyRewrite,
  ...graphsRewrite,
  ...discreteMathematicsRewrite,
};
