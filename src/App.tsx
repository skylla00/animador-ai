import "./index.css";
import { useCanvasEngine } from "./features/canvas/useCanvasEngine";
import WorkspaceLayout from "./features/workspace/WorkspaceLayout";

export default function App() {
  const canvasEngine = useCanvasEngine();

  return <WorkspaceLayout engine={canvasEngine} />;
}
