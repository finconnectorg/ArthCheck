import { Router, type IRouter } from "express";
import healthRouter from "./health";
import checksRouter from "./checks";
import claimsRouter from "./claims";
import anthropicRouter from "./anthropic";
import usersRouter from "./users";
import adminRouter from "./admin";
import exploreRouter from "./explore";

const router: IRouter = Router();

router.use(healthRouter);
router.use(checksRouter);
router.use(claimsRouter);
router.use(anthropicRouter);
router.use(usersRouter);
router.use(adminRouter);
router.use(exploreRouter);

export default router;
