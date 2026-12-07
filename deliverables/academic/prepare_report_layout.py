"""Build the native Word layout for preparation, never the final submission."""
import json
import argparse
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION_START
from docx.text.paragraph import Paragraph
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--cover-reference', type=Path)
args = parser.parse_args()
data = json.loads((ROOT / 'content_manifest.json').read_text(encoding='utf-8'))
document = Document()
section = document.sections[0]
section.page_width, section.page_height = Cm(21), Cm(29.7)
section.top_margin = section.bottom_margin = Cm(2.5)
section.left_margin, section.right_margin = Cm(3), Cm(2)
for name in ['Normal', 'Title', 'Heading 1', 'Heading 2', 'Caption']:
    style = document.styles[name]
    style.font.name = 'Times New Roman'
    style.font.size = Pt(13)
    style.font.color.rgb = RGBColor(0, 0, 0)
    fonts = style.element.get_or_add_rPr().rFonts
    for key in list(fonts.attrib):
        if key.endswith('Theme'):
            del fonts.attrib[key]
    for key in ['ascii', 'hAnsi', 'eastAsia', 'cs']:
        fonts.set(qn('w:' + key), 'Times New Roman')
    for border in style.element.xpath('./w:pPr/w:pBdr'):
        border.getparent().remove(border)
    style.paragraph_format.line_spacing = 1.3
    style.paragraph_format.space_before = Pt(6)
    style.paragraph_format.space_after = Pt(6)
document.styles['Normal'].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
document.styles['Heading 1'].font.bold = True
document.styles['Heading 1'].font.size = Pt(14)

def field(paragraph, instruction):
    run = paragraph.add_run()
    for kind, text in [('begin', None), (None, instruction), ('end', None)]:
        element = OxmlElement('w:fldChar' if kind else 'w:instrText')
        if kind:
            element.set(qn('w:fldCharType'), kind)
        else:
            element.set(qn('xml:space'), 'preserve')
            element.text = ' ' + text + ' '
        run._r.append(element)

footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
field(footer, 'PAGE')
if args.cover_reference:
    reference = Document(args.cover_reference)
    # Reuse the actual cover paragraphs, their run formatting, tabs and logo.
    # No other group's report content, screenshots or member data is copied.
    replacements = {
        6: 'ĐỀ TÀI: ' + data['title_vi'],
        7: 'Giảng viên hướng dẫn :\t[GIẢNG VIÊN]',
        8: 'Nhóm sinh viên thực hiện:',
        9: '[HỌ TÊN 1 — MSV]',
        10: '[HỌ TÊN 2 — MSV]',
        11: '', 12: '',
        13: 'Lớp: [LỚP]', 14: 'Nhóm: [SỐ NHÓM]',
        16: '[ĐỊA ĐIỂM], năm ' + str(data['cover']['year']),
    }
    for index, original in enumerate(reference.paragraphs[:17]):
        element = deepcopy(original._p)
        for blip in element.xpath('.//a:blip'):
            old_id = blip.get(qn('r:embed'))
            if old_id:
                part = reference.part.related_parts[old_id]
                new_id, _ = document.part.get_or_add_image(BytesIO(part.blob))
                blip.set(qn('r:embed'), new_id)
        for br in element.xpath('.//w:br[@w:type="page"]'):
            br.getparent().remove(br)
        document.element.body.insert(len(document.element.body) - 1, element)
        paragraph = Paragraph(element, document._body)
        if index in replacements:
            texts = element.xpath('.//w:t')
            if texts:
                first = texts[0]
                parent = first.getparent()
                position = parent.index(first)
                parent.remove(first)
                for part_index, part in enumerate(replacements[index].split('\t')):
                    if part_index:
                        parent.insert(position, OxmlElement('w:tab'))
                        position += 1
                    node = OxmlElement('w:t')
                    node.set(qn('xml:space'), 'preserve')
                    node.text = part
                    parent.insert(position, node)
                    position += 1
                for node in texts[1:]:
                    node.text = ''
        for run in paragraph.runs:
            if not run.font.name:
                run.font.name = 'Arial'
        if index in [0, 1, 2, 3, 4, 5, 6, 16]:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if index == 3:
            paragraph.paragraph_format.left_indent = Cm(0)
            paragraph.paragraph_format.first_line_indent = Cm(0)
            for node in element.xpath('.//w:t'):
                if not node.text or not node.text.strip():
                    node.text = ''
        if index in [9, 10]:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
            paragraph.paragraph_format.left_indent = Cm(7.62)
            paragraph.paragraph_format.first_line_indent = Cm(0)
        if index == 7:
            paragraph.paragraph_format.tab_stops.clear_all()
            paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(7.62))
        if index in [13, 14]:
            paragraph.paragraph_format.left_indent = Cm(1.27)
            paragraph.paragraph_format.first_line_indent = Cm(0)
    section.top_margin = section.bottom_margin = section.left_margin = section.right_margin = Cm(2.54)
    section.different_first_page_header_footer = True
    body_section = document.add_section(WD_SECTION_START.NEW_PAGE)
    body_section.top_margin = body_section.bottom_margin = Cm(2.5)
    body_section.left_margin, body_section.right_margin = Cm(3), Cm(2)
    body_section.different_first_page_header_footer = False
else:
    for text in [data['cover']['university'], data['cover']['school'], data['cover']['faculty']]:
        paragraph = document.add_paragraph(text)
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph = document.add_paragraph('HỌC PHẦN ĐIỆN TOÁN ĐÁM MÂY')
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.runs[0].bold = True
    paragraph = document.add_paragraph(data['title_vi'], 'Title')
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_paragraph('BẢN LAYOUT CHUẨN BỊ — CHƯA PHẢI BÁO CÁO KẾT QUẢ CUỐI')
    for label, key in [('Giảng viên', 'lecturer'), ('Sinh viên', 'members'), ('Địa điểm', 'location')]:
        document.add_paragraph(label + ': ' + data['cover'][key])
    document.add_paragraph(str(data['cover']['year']))
    document.add_page_break()
document.add_paragraph('MỤC LỤC', 'Title')
field(document.add_paragraph(), 'TOC \\o "1-3" \\h \\z \\u')
document.add_paragraph('LỜI MỞ ĐẦU', 'Title')
document.add_paragraph('Đề tài nghiên cứu cách xây dựng một ứng dụng trợ lý AI có xác thực, lưu trữ hội thoại và khả năng truy cập qua Internet. Trọng tâm của học phần là kiến trúc triển khai Cloud, phân tách trách nhiệm giữa giao diện, API và cơ sở dữ liệu, cùng các biện pháp bảo vệ dữ liệu và kiểm soát chi phí.')
document.add_paragraph('Phạm vi V1 hướng tới kiến trúc sử dụng API thực tế. Các khả năng chưa được kiểm chứng, đặc biệt việc chạy mã không tin cậy trong Cloud sandbox, không được mô tả là chức năng đã phát hành. Bản này chỉ chuẩn bị định dạng và nội dung nền; kết quả triển khai sẽ được bổ sung theo evidence của revision cuối.')
document.add_page_break()
drafts = [
    'Bài toán nhận tài khoản, prompt và các lựa chọn được hỗ trợ; API kiểm tra session, quyền truy cập, cấu hình provider và quota trước khi xử lý. Kết quả hội thoại cần được trả về theo luồng và lưu để người dùng truy cập lại. Luồng cuối phải được đối chiếu với source và kiểm thử trên bản triển khai được chốt.',
    'DigitalOcean Droplet là dịch vụ IaaS cung cấp máy ảo để nhóm quản lý hệ điều hành, phần mềm và mạng. Inventory hiện có xác nhận một Droplet ở Singapore; điều đó chưa chứng minh toàn bộ topology bên trong host. Docker Compose, Nginx và PostgreSQL phải được mô tả theo cấu hình thực tế sau kiểm tra, không gọi PostgreSQL trong container là dịch vụ database được quản lý.',
    'Phân công phải dựa trên issue, PR và evidence có thể đối chiếu. Vai trò được giao không đồng nghĩa với toàn bộ công việc do chính người đó thực hiện; hỗ trợ của coding agent và review của con người cần được phân biệt. Chưa điền họ tên đầy đủ hoặc mã sinh viên khi chưa có nguồn xác nhận.',
    'Kế hoạch gồm phân tích, thiết kế, xây dựng, tích hợp, kiểm thử, triển khai và nghiệm thu. Feature freeze giới hạn công việc vào hoàn thiện V1; Real-only loại bỏ lựa chọn Mock/Real khỏi sản phẩm và giữ fixtures trong kiểm thử. Ngày thực tế sẽ lấy từ Linear và Git, không suy ra từ ngày soạn báo cáo.',
    'Phần triển khai sẽ mô tả chuẩn bị revision, cấu hình truy cập, môi trường, database, API, frontend, HTTPS, monitoring và khôi phục. Mỗi bước cần mục đích, thao tác, kết quả mong đợi, kết quả thực tế và ảnh đã làm sạch. Không chạy lại thao tác production hoặc thao tác phá hủy chỉ để có ảnh minh họa.',
    'CHƯA CHỐT KẾT QUẢ RELEASE. Kiểm tra public hiện tại chỉ xác nhận trang login và health trả HTTP 200 với TLS hợp lệ; deployed SHA, database connectivity, luồng đăng nhập và hội thoại của V1 chưa được chứng minh. Kết quả 529 web tests thuộc candidate 5898671 và không được gắn nhãn acceptance của final deployment.',
    'Kết luận cuối sẽ đánh giá mức độ đáp ứng bài toán dựa trên evidence triển khai. Memory, Plugins, nhập workspace, đóng gói artifact và isolated Cloud execution chỉ thuộc hướng phát triển khi chưa phát hành. Không điền benchmark, uptime hoặc bảo đảm bảo mật chưa được đo hoặc kiểm chứng.'
]
for index, (title, text) in enumerate(zip(data['main_sections'], drafts), 1):
    document.add_heading(f'PHẦN {index}. {title}', level=1)
    document.add_paragraph(text)
document.core_properties.title = data['title_vi']
document.core_properties.subject = 'Layout chuẩn bị; không phải bản nộp cuối'
document.core_properties.author = 'Giga Project'
out = ROOT / '_work'
out.mkdir(exist_ok=True)
document.save(out / 'Giga_BaoCao_Layout.docx')
print('Created native DOCX preparation layout.')
