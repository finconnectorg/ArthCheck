import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, claimsTable } from "@workspace/db";
import { GetClaimParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/claims/:id", async (req, res): Promise<void> => {
  const params = GetClaimParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [claim] = await db
    .select()
    .from(claimsTable)
    .where(eq(claimsTable.id, params.data.id));

  if (!claim) {
    res.status(404).json({ error: "Claim not found" });
    return;
  }

  res.json(claim);
});

export default router;
