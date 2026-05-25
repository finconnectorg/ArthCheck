import { Router, type IRouter } from "express";
import healthRouter from "./health";
import checksRouter from "./checks";
import claimsRouter from "./claims";
import anthropicRouter from "./anthropic";

const router: IRouter = Router();

router.use(healthRouter);
router.use(checksRouter);
router.use(claimsRouter);
router.use(anthropicRouter);

export default router;
