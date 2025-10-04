
'use server'

import { createClient } from "@/lib/supabase/server";
import { format } from "date-fns";

const TEACHERS_COLLECTION = 'teachers';

const generateEmployeeId = (length: number) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// Helper function to clean FormData values
const cleanValue = (value: any): any => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? null : trimmed;
    }
    return value;
}

export const addTeacher = async (formData: FormData) => {
    const supabase = createClient();
    const teacherData = Object.fromEntries(formData.entries());

    try {
        const requiredFields = ['name', 'email', 'dob', 'father_name', 'mother_name', 'phone_number', 'address', 'role', 'subject', 'joining_date'];
        const missingFields = requiredFields.filter(field => !cleanValue(teacherData[field]));
        
        if (missingFields.length > 0) {
            throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(teacherData.email as string)) {
            throw new Error('Invalid email format');
        }

        const { data: functionData, error: functionError } = await supabase.functions.invoke('create-user', {
            body: {
                email: (teacherData.email as string).toLowerCase().trim(),
                user_metadata: {
                    full_name: teacherData.name,
                    role: 'teacher',
                    avatar_url: cleanValue(teacherData.photo_url)
                }
            }
        });

        if (functionError) {
            console.error("Error creating auth user for teacher:", functionError);
            throw new Error(`Failed to create auth user: ${functionError.message}`);
        }

        const user = functionData?.user;
        if (!user || !user.id) {
            throw new Error("Could not create user for teacher - no user ID returned");
        }

        const employee_id = generateEmployeeId(10);
        
        let bank_account = null;
        try {
            if (teacherData.bank_account) {
                 const parsed = JSON.parse(teacherData.bank_account as string);
                 const hasValues = Object.values(parsed).some(v => v !== null && v !== undefined && v !== '');
                 bank_account = hasValues ? parsed : null;
            }
        } catch(e) {
            console.warn('Could not parse bank account details');
        }

        const finalTeacherData: any = {
            employee_id: employee_id,
            auth_uid: user.id,
            name: cleanValue(teacherData.name),
            email: (teacherData.email as string).toLowerCase().trim(),
            dob: cleanValue(teacherData.dob),
            father_name: cleanValue(teacherData.father_name),
            mother_name: cleanValue(teacherData.mother_name),
            phone_number: cleanValue(teacherData.phone_number),
            address: cleanValue(teacherData.address),
            role: cleanValue(teacherData.role),
            subject: cleanValue(teacherData.subject),
            joining_date: cleanValue(teacherData.joining_date),
            photo_url: cleanValue(teacherData.photo_url),
            gender: cleanValue(teacherData.gender),
            qualifications: teacherData.qualifications ? JSON.parse(teacherData.qualifications as string) : null,
            class_teacher_of: cleanValue(teacherData.class_teacher_of),
            classes_taught: teacherData.classes_taught ? JSON.parse(teacherData.classes_taught as string) : [],
            work_experience: cleanValue(teacherData.work_experience),
            bank_account: bank_account,
             aadhar_number: cleanValue(teacherData.aadhar_number),
            pan_number: cleanValue(teacherData.pan_number),
        };

        const { data: insertedData, error: dbError } = await supabase
            .from(TEACHERS_COLLECTION)
            .insert([finalTeacherData])
            .select();

        if (dbError) {
            console.error('Database insert error:', JSON.stringify(dbError, null, 2));
            await supabase.functions.invoke('delete-user', { body: { uid: user.id } });
            throw new Error(`Database error: ${dbError.message || 'Failed to insert teacher'}`);
        }

        return { success: true, data: insertedData };

    } catch (e: any) {
        console.error('Error in addTeacher:', e);
        throw new Error(e.message || 'Failed to add teacher');
    }
};
