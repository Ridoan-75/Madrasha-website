import { connection } from "next/server";
import { authorize, AuthorizationError } from "@/server/auth/guard";
import { tableResponse } from "@/server/export/files";

export async function GET() {
  await connection();
  try {
    await authorize("students.manage");
    return tableResponse("student-import-template", ["student_id", "name_bn", "name_en", "gender", "date_of_birth", "father_name", "mother_name", "guardian_phone", "class_code", "section", "roll", "registration_no"], [], "xlsx");
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Forbidden", { status: 403 });
    return new Response("Error", { status: 500 });
  }
}
