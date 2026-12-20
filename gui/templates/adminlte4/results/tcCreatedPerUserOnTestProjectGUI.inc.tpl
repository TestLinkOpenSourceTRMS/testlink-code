{* 
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource tcCreatedPerUserOnTestProjectGUI.tpl
@author     Bruno P. Kinoshita


*}
    <div class="workBack">
{include file="inc_datepicker.tpl"}
      <form action="lib/results/tcCreatedPerUserOnTestProject.php" method="post">
        <input type="hidden" id="tproject_id" name="tproject_id" value="{$gui->tproject_id|escape}" />
        <input type="hidden" id="do_action" name="do_action" value="result" />
        <div>
        <table class="{#item_view_table#}" id="item_view">
          <thead class="{#item_view_thead#}">
            <tr>
                <th width="34%">{$labels.th_user}</th>
                <th width="33%">{$labels.th_start_time}</th>
                <th width="33%">{$labels.th_end_time}</th>
            </tr>
          </thead>
          <tbody>  
            <tr>
            	<td align="center">
                <select name="user_id">
                  {foreach key=user item=login from=$gui->users->items}
                    <option value="{$user}" {if $user == $gui->user_id} selected="selected" {/if}>{$login|escape}</option>
                  {/foreach}
		  	        </select>
                </td>
                <td align="center">
                   <table border='0'>
                    <tr>
                        <td>{$labels.date}</td>
                        <td>
                            <input class="tl-datepicker" type="text" 
                                   name="selected_start_date" id="selected_start_date" 
                                   value="{$gui->selected_start_date|escape}"  
                                   readonly="readonly" />
                            <i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="{$labels.show_calender}" onclick="tlToggleDatepicker(document.getElementById('selected_start_date'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
                        </td>
                    </tr>
                    <tr>
                        <td>{$labels.hour}</td>
                        <td align='left'>{html_select_time prefix="start_" display_minutes=false 
                                                           time=$gui->selected_start_time  
                                                           display_seconds=false use_24_hours=true}
                        </td>
                    </tr>
                  </table>
                </td>
                <td align="center">
                   <table border='0'>
                       <tr>
                           <td>{$labels.date}</td>
                           <td>
                                <input class="tl-datepicker" type="text" 
                                       name="selected_end_date" id="selected_end_date" 
                                       value="{$gui->selected_end_date|escape}"  readonly />
                                <i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="{$labels.show_calender}" onclick="tlToggleDatepicker(document.getElementById('selected_end_date'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
                           </td>
                       </tr>
                       <tr>
                           <td>{$labels.hour}</td>
                           <td align='left'>{html_select_time prefix="end_" display_minutes=false 
                                                          time=$gui->selected_end_time
                                                          display_seconds=false use_24_hours=true}</td>
                       </tr>
                   </table>
                </td>
            </tr>
          </tbody>  
          </table>
        </div>
        <div>
                <input class="{#BUTTON_CLASS#}" type="submit"
                       name="doIt" id="doIt" 
                       value="{$labels.submit_query}"/>
        </div>
      </form>
    </div>